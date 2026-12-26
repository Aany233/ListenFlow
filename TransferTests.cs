using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
partial class Shell {
    // A deterministic transport for --selftest. No real network traffic.
    sealed class StalledStream:MemoryStream{
        public override async Task<int> ReadAsync(byte[] b,int o,int n,CancellationToken token){
            await Task.Delay(300,token);return 0;
        }
    }
    sealed class TestHandler:HttpMessageHandler{
        string mode;
        public TestHandler(string m){mode=m;}
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken token){
            if(mode=="connect"||mode=="cancel")await Task.Delay(450,token);
            var r=new HttpResponseMessage(HttpStatusCode.OK);
            if(mode=="403"){r.StatusCode=HttpStatusCode.Forbidden;return r;}
            if(mode=="html"){r.Content=new StringContent("<html>Oops</html>");return r;}
            if(mode=="idle"){r.Content=new StreamContent(new StalledStream());return r;}
            if(mode=="text"){r.Content=new StringContent("<div>Test &amp; check</div>");return r;}
            byte[] bytes=new byte[102400];bytes[0]=73;bytes[1]=68;bytes[2]=51;
            r.Content=new ByteArrayContent(bytes);
            if(mode=="short")r.Content.Headers.ContentLength=200000;
            return r;
        }
    }
    sealed class Counter:IProgress<Tuple<string,long,long>>{
        public bool progress,check;
        public void Report(Tuple<string,long,long> msg){
            if(msg.Item1=="body"&&msg.Item2>0&&msg.Item2<msg.Item3)progress=true;
            if(msg.Item1=="check")check=true;
        }
    }
    async Task TestTransfers(){
        var cases=new Dictionary<string,string>{{"connect","连接超时"},{"idle","传输中断"},{"cancel","已取消"},{"403","HTTP 403"},{"short","未下载完整"},{"html","未收到音频"},{"ok",""},{"text",""}};
        foreach(var item in cases){
            var progress=new Counter();
            using(var user=new CancellationTokenSource()){
                if(item.Key=="cancel")user.CancelAfter(35);
                try{
                    var result=await Transfer(Origin("202512-1",item.Key=="text"?"text":"link"),"202512-1",item.Key!="text",user.Token,progress,new TestHandler(item.Key),item.Key=="connect"?80:1500,110);
                    if(item.Value!="")throw new Exception("Expected failure "+item.Key);
                    if(item.Key=="ok"&&(!progress.progress||!progress.check))throw new Exception("Progress test failed");
                    if(item.Key=="text"&&result.ToString().Trim()!="Test & check")throw new Exception("Text test failed");
                }catch(Exception ex){
                    if(item.Value==""||!ex.Message.Contains(item.Value))throw;
                }
            }
        }
        if(Directory.GetFiles(Launch.Media,"*.part").Length>0)throw new Exception("Partial files left behind");
        File.WriteAllText("transfer-test.txt","PASS connection deadline / idle / cancellation / 403 / short / html / body progress / transcript");
    }
}
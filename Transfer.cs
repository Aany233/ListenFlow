using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;

partial class Shell {
    // All URLs come from the embedded catalogue. No model credentials or cookies.
    const int ConnectMs=12000, IdleMs=18000;
    static string WebError(Exception e){
        var w=e.GetBaseException() as WebException;
        if(w==null)w=e.InnerException as WebException;
        if(w!=null){
            switch(w.Status){
            case WebExceptionStatus.NameResolutionFailure:return "域名解析失败，请检查网络或 DNS。";
            case WebExceptionStatus.ProxyNameResolutionFailure:return "系统代理无法连接。";
            case WebExceptionStatus.TrustFailure:case WebExceptionStatus.SecureChannelFailure:return "安全连接失败，请检查系统时间和证书。";
            case WebExceptionStatus.ConnectFailure:return "无法连接到资源网站。";
            case WebExceptionStatus.Timeout:return "网站连接超时。";
            case WebExceptionStatus.ConnectionClosed:case WebExceptionStatus.ReceiveFailure:return "连接中断，文件未传完。";
            }
        }
        return "网络连接失败，请检查网络或打开来源页面。";
    }
    static async Task<T> Bounded<T>(Task<T> operation,CancellationToken token){
        // Some framework handlers do not interrupt DNS or a blocked stream immediately.
        var signal=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        using(token.Register(()=>signal.TrySetResult(true))){
            if(await Task.WhenAny(operation,signal.Task).ConfigureAwait(false)!=operation){
                Observe(operation);
                throw new OperationCanceledException(token);
            }
            return await operation.ConfigureAwait(false);
        }
    }
    static async void Observe<T>(Task<T> task){
        try{var disposable=(object)await task.ConfigureAwait(false) as IDisposable;if(disposable!=null)disposable.Dispose();}catch{}
    }
    async Task<object> FetchPaper(string id,bool sound,bool backup,string request){
        Uri url=Origin(id,sound?(backup?"mirror":"link"):"text");
        string job="paper:"+id+(sound?"audio":"text");
        if(jobs.ContainsKey(job))throw new Exception("该资源已在获取中。");
        using(var ct=new CancellationTokenSource()){
            jobs.Add(job,ct);
            var progress=new Progress<Tuple<string,long,long>>(p=>{
                if(!closing&&!view.IsDisposed&&jobs.ContainsKey(job)&&jobs[job]==ct)
                    view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {transfer=request,stage=p.Item1,bytes=p.Item2,total=p.Item3}));
            });
            try{
                return await Task.Run(()=>Transfer(url,id,sound,ct.Token,progress,null,ConnectMs,IdleMs));
            }finally{jobs.Remove(job);}
        }
    }
    static async Task<object> Transfer(Uri url,string id,bool sound,CancellationToken user,IProgress<Tuple<string,long,long>> progress,HttpMessageHandler test,int connect,int idle){
        var handler=test??new HttpClientHandler{UseCookies=false,AllowAutoRedirect=false,AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate};
        using(var client=new HttpClient(handler))
        using(var maxTime=new CancellationTokenSource(sound?180000:30000))
        using(var watchdog=new CancellationTokenSource())
        using(var linked=CancellationTokenSource.CreateLinkedTokenSource(user,watchdog.Token,maxTime.Token)){
            var token=linked.Token;
            client.Timeout=Timeout.InfiniteTimeSpan;
            client.DefaultRequestHeaders.UserAgent.ParseAdd("ListenFlow/4.0");
            client.DefaultRequestHeaders.Accept.ParseAdd(sound?"audio/mpeg, audio/*;q=0.9, */*;q=0.5":"text/html, */*;q=0.8");
            bool connected=false;long received=0,total=0;
            string name=Guid.NewGuid().ToString("N")+".mp3",path=Path.Combine(Launch.Media,name);
            string tmp=sound?path+".part":null;
            try{
                watchdog.CancelAfter(connect);
                var uri=url;
                for(int hop=0;hop<=3;hop++){
                    using(var r=await Bounded(client.GetAsync(uri,HttpCompletionOption.ResponseHeadersRead,token),token)){
                        int status=(int)r.StatusCode;
                        if(status>=300&&status<400&&r.Headers.Location!=null){
                            var next=new Uri(uri,r.Headers.Location);
                            if(next.Scheme!="https"||next.Host!=url.Host||!next.IsDefaultPort||next.UserInfo!="")throw new InvalidDataException("来源跳转至其他站点，请在浏览器中查看。");
                            uri=next;continue;
                        }
                        if(!r.IsSuccessStatusCode||status==206)throw new InvalidDataException("来源返回 HTTP "+status+"。");
                        connected=true;watchdog.CancelAfter(idle);
                        if(r.Content==null)throw new InvalidDataException("来源没有返回文件。");
                        string type=r.Content.Headers.ContentType==null?"":r.Content.Headers.ContentType.MediaType;
                        if(sound&&(type.StartsWith("text/",StringComparison.OrdinalIgnoreCase)||type.Contains("json")))throw new InvalidDataException("网站返回了网页或提示信息，未收到音频。");
                        long limit=sound?150L*1024*1024:5L*1024*1024;
                        total=r.Content.Headers.ContentLength??0;
                        if(total>limit)throw new InvalidDataException("文件过大，请改用本地导入。");
                        progress.Report(Tuple.Create("body",0L,total));
                        var clock=Stopwatch.StartNew();
                        using(var src=await Bounded(r.Content.ReadAsStreamAsync(),token))
                        using(var dst=sound?(Stream)new FileStream(tmp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,65536,true):new MemoryStream()){
                            var buf=new byte[65536];
                            for(;;){
                                int n=await Bounded(src.ReadAsync(buf,0,buf.Length,token),token);
                                if(n==0)break;
                                watchdog.CancelAfter(idle);received+=n;
                                if(received>limit)throw new InvalidDataException("文件超过允许大小。");
                                await dst.WriteAsync(buf,0,n,token);
                                if(clock.ElapsedMilliseconds>=180||received==n){progress.Report(Tuple.Create("body",received,total));clock.Restart();}
                            }
                            watchdog.CancelAfter(Timeout.Infinite);
                            token.ThrowIfCancellationRequested();
                            if(received==0||total>0&&received!=total)throw new InvalidDataException("文件未下载完整，请重试。");
                            progress.Report(Tuple.Create("check",received,total));
                            if(!sound)return TextOnly(Encoding.UTF8.GetString(((MemoryStream)dst).ToArray()));
                            dst.Position=0;
                            int a=dst.ReadByte(),b=dst.ReadByte(),c=dst.ReadByte();
                            if(dst.Length<65536||!((a==73&&b==68&&c==51)||(a==255&&(b&224)==224)))throw new InvalidDataException("文件没有有效的 MP3 标识。");
                        }
                        token.ThrowIfCancellationRequested();
                        File.Move(tmp,path);
                        return new {file=name,name=id+".mp3"};
                    }
                }
                throw new InvalidDataException("来源跳转过多。");
            }catch(Exception e){
                if(user.IsCancellationRequested)throw new IOException("已取消获取。");
                if(maxTime.IsCancellationRequested)throw new IOException(sound?"该音源已达到 180 秒总时限。":"获取原文超过 30 秒。");
                if(watchdog.IsCancellationRequested)throw new IOException(!connected?"连接超时，"+connect/1000+" 秒内未收到响应。":"传输中断，连续 "+idle/1000+" 秒未收到数据。");
                if(e is InvalidDataException)throw;
                if(e is HttpRequestException||e is WebException||e is OperationCanceledException)throw new IOException(WebError(e));
                if(e is IOException)throw new IOException("文件传输或写入中断，请检查网络和磁盘空间。");
                throw;
            }finally{if(tmp!=null&&File.Exists(tmp))File.Delete(tmp);}
        }
    }
}
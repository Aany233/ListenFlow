using System;
using System.IO;
using System.Text;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Drawing;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
[assembly:System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly:AssemblyTitle("ListenFlow")]
[assembly:AssemblyProduct("ListenFlow")]
[assembly:AssemblyVersion("4.0.0.6")]
[assembly:AssemblyFileVersion("4.0.3.3")]
[assembly:AssemblyInformationalVersion("4.0 Alpha 3.3")]
[assembly:AssemblyCompany("Aany")]
[assembly:AssemblyCopyright("Copyright © 2026 Aany")]
[assembly:AssemblyDescription("Designed and developed by Aany · ande_yang@sjtu.edu.cn")]

class Launch {
    public static string Root, Assets, Media;
    public static bool Test;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    static byte[] Bytes(string name){
        using(Stream s=typeof(Launch).Assembly.GetManifestResourceStream(name))
        using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}
    }
    [STAThread] static void Main(string[] args){
        Test=args.Length==1 && args[0]=="--selftest";
        bool first;
        using(Mutex mutex=new Mutex(true,Test?"ListenFlowSmoke4":"ListenFlowMain4",out first)){
            if(!first){if(!Test)MessageBox.Show("ListenFlow 已在运行，请切换到原窗口。","ListenFlow");return;}
            try{
                SetProcessDPIAware();
                Application.EnableVisualStyles();
                AppDomain.CurrentDomain.AssemblyResolve+=(sender,e)=>{
                    string name=new AssemblyName(e.Name).Name;
                    if(name=="Microsoft.Web.WebView2.Core"||name=="Microsoft.Web.WebView2.WinForms")return Assembly.Load(Bytes(name+".dll"));
                    return null;
                };
                Root=Test?Path.Combine(Path.GetTempPath(),"ListenFlowTest"+Guid.NewGuid().ToString("N")):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ListenFlow");
                Assets=Path.Combine(Root,"Interface4");
                Directory.CreateDirectory(Assets);
                Media=Shell.LoadLocation();
                if(Test)Directory.SetCurrentDirectory(Root);
                foreach(string n in typeof(Launch).Assembly.GetManifestResourceNames()){
                    if(n.EndsWith(".dll")&&n!="WebView2Loader.dll")continue;
                    var path=Path.Combine(n=="WebView2Loader.dll"?Root:Assets,n);
                    File.WriteAllBytes(path,Bytes(n));
                }
                Start();
            }catch(Exception e){Error(e);}
        }
    }
    static void Start(){using(var f=new Shell())Application.Run(f);}
    public static void Error(Exception e){
        if(Test){File.WriteAllText(Path.Combine(Launch.Root??Path.GetTempPath(),"test-error.txt"),e.ToString()); Environment.ExitCode=2;}
        else MessageBox.Show(e.Message+"\n请确认 Windows x64 系统已经安装 Microsoft Edge WebView2 运行时。","ListenFlow 启动失败");
    }
}
partial class Shell:Form {
    readonly Store store=new Store(Path.Combine(Launch.Root,"ListenFlow.db"));
    readonly WebView2 view=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=33554432};
    readonly Dictionary<string,CancellationTokenSource> jobs=new Dictionary<string,CancellationTokenSource>();
    bool closing;
    const string Page="https://app.listenflow.test/index.html";
    public Shell(){
        Text="ListenFlow";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);BackColor=Color.White;
        StartPosition=FormStartPosition.CenterScreen;
        Size scr=Screen.PrimaryScreen.WorkingArea.Size;
        MinimumSize=new Size(860,590);
        ClientSize=new Size(Math.Min(1440,scr.Width-64),Math.Min(900,scr.Height-96));
        if(Launch.Test){StartPosition=FormStartPosition.Manual;Location=new Point(-5000,0);ShowInTaskbar=false;ClientSize=new Size(1360,850);}
        view.Dock=DockStyle.Fill;Controls.Add(view);Shown+=Init;
        FormClosing+=async(s,e)=>{
            if(closing||Launch.Test||view.CoreWebView2==null)return;
            if(storageBusy){e.Cancel=true;return;}
            e.Cancel=true;
            try{
                await view.ExecuteScriptAsync("window.flush && flush(true)");
                for(int i=0;i<40;i++){
                    await Task.Delay(50);
                    if(await view.ExecuteScriptAsync("!window.unsaved")== "true"){closing=true;Close();return;}
                }
            }catch{}
            if(MessageBox.Show("未能确认数据已保存。仍然退出吗？","ListenFlow",MessageBoxButtons.YesNo)==DialogResult.Yes){closing=true;Close();}
        };
        FormClosed+=(s,e)=>{closing=true;foreach(var j in jobs.Values)j.Cancel();store.Dispose();};
    }
    readonly System.Windows.Forms.Timer scaleTimer=new System.Windows.Forms.Timer { Interval=65 };
    double dpiScale=1.0, readingScale=1.0;
    // Scale from host pixels only. A zoom change must not feed back into the size calculation.
    void ResizeContent(){
        if(closing||view.IsDisposed||WindowState==FormWindowState.Minimized)return;
        int w=view.ClientSize.Width,h=view.ClientSize.Height;
        if(w<100||h<100)return;
        double factor=Math.Min(w/1440.0,h/900.0);
        double dpiBias=Math.Pow(dpiScale/1.5,.20);
        double desired=1.255*Math.Pow(factor,.68)*dpiBias*readingScale;
        double limit=Math.Min(w/845.0,h/558.0);
        double px=Math.Min(Math.Max(1,desired),Math.Min(limit,2.85));
        double zoom=Math.Round(px/dpiScale,3);
        if(Math.Abs(view.ZoomFactor-zoom)>.0005)view.ZoomFactor=zoom;
    }
    async void Init(object sender,EventArgs e){
        try{
            CoreWebView2Environment.SetLoaderDllFolderPath(Launch.Root);
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Launch.Root,"Runtime"));
            await view.EnsureCoreWebView2Async(env);
            var w=view.CoreWebView2;
            w.Settings.IsZoomControlEnabled=false;
            using(var graphics=CreateGraphics())dpiScale=graphics.DpiX/96.0;
            scaleTimer.Tick+=(o,args)=>{scaleTimer.Stop();ResizeContent();};
            view.SizeChanged+=(o,args)=>{scaleTimer.Stop();scaleTimer.Start();};
            ResizeContent();
            FormClosed+=(o,args)=>scaleTimer.Dispose();
            w.Settings.AreDevToolsEnabled=false;w.Settings.AreDefaultContextMenusEnabled=false;
            w.Settings.AreBrowserAcceleratorKeysEnabled=false;w.Settings.IsStatusBarEnabled=false;
            w.Settings.IsPasswordAutosaveEnabled=false;w.Settings.IsGeneralAutofillEnabled=false;
            w.SetVirtualHostNameToFolderMapping("app.listenflow.test",Launch.Assets,CoreWebView2HostResourceAccessKind.Deny);
            MapAudio(Launch.Media);
            w.NavigationStarting+=(o,a)=>{a.Cancel=a.Uri!=Page;};
            w.NewWindowRequested+=(o,a)=>a.Handled=true;
            w.PermissionRequested+=(o,a)=>a.State=CoreWebView2PermissionState.Deny;
            w.WebMessageReceived+=Receive;
            if(Launch.Test) w.NavigationCompleted+=CheckWindow;
            w.Navigate(Page);
        }catch(Exception ex){Launch.Error(ex);closing=true;Close();}
    }
    async Task CheckLayout(){
        double normal=0;
        foreach(var size in new [] {new Size(1440,900),new Size(2048,1200),new Size(2560,1500),new Size(1040,680)}){
            ClientSize=size;
            await Task.Delay(360);
            foreach(string p in new[]{"book","settings","library","paper"}){
                await view.ExecuteScriptAsync(p=="library"?"libTab='cet';selectedPaper='';go('lib')":p=="paper"?"selectedPaper='202506-1';go('lib')":"go('"+p+"')");
                await Task.Delay(210);
                string result=await view.ExecuteScriptAsync(@"(()=>{
                    const width=e=>e.scrollWidth-e.clientWidth;
                    const box=s=>document.querySelector(s).getBoundingClientRect();
                    const x=box('header').left, y=box('header+*').left;
                    const px=Math.round(parseFloat(getComputedStyle(document.querySelector('.nav')).fontSize)*devicePixelRatio*10)/10;
                    return [px,Math.round(x-y),width(document.querySelector('main')),width(document.body),innerWidth,innerHeight]
                })()");
                var vals=json.Deserialize<double[]>(result);
                File.AppendAllText("layout.txt",size.Width+" "+p+" "+result+"\n");
                if(vals[1]!=0||vals[2]>2||vals[3]>2)throw new Exception("Layout overflow "+result);
                if(size.Width==1440)normal=vals[0];
                if(size.Width==2048&&vals[0]<normal*1.12)throw new Exception("Window resize did not scale navigation");
                if(size.Width==1440||size.Width==2048)
                    using(var f=File.Create(p+"-"+size.Width+".png"))await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
        }
        ClientSize=new Size(1440,900);
        await Task.Delay(300);
        await view.ExecuteScriptAsync("go('settings');$('#scale').value='115';$('#scale').onchange()");
        await Task.Delay(400);
        if(readingScale!=1.15||!store.Read().Contains("\"uiScale\":115"))throw new Exception("UI scale preference not saved");
        await view.ExecuteScriptAsync("$('#scale').value='100';$('#scale').onchange()");
    }
    async void CheckWindow(object sender,CoreWebView2NavigationCompletedEventArgs e){
        view.CoreWebView2.NavigationCompleted-=CheckWindow;
        try{
            await Task.Delay(1100);
            Origin("202506-1","link");
            await TestTransfers();
            foreach(string month in new[]{"202406","202412","202506","202512"})
                foreach(string set in new[]{"-1","-2"})foreach(string kind in new[]{"text","url","link","mirror","mirrorPage"})Origin(month+set,kind);
            if(TextOnly("<div>Test &amp; check</div><script>alert(1)</script>").Trim()!="Test & check")throw new Exception("HTML parser failed");
            await view.ExecuteScriptAsync("if(dialog.open)action('helpSkip')");
            foreach(string page in new[]{"home","listen","analysis"}){
                if(page=="listen")await view.ExecuteScriptAsync("openTask(db.tasks[0].id,2);task.lines=SAMPLE.lines.slice(0,4);task.draft='Did you notice the garden';task.pos=10;task.a=8.428;task.b=13.657;work();");
                if(page=="analysis")await view.ExecuteScriptAsync("task.draft='';task.final='Have you seen the library on campus? Yes I just went there for the first time yesterday. '+SAMPLE.lines.slice(2).join(' '); setStep(4)");
                await Task.Delay(850);
                File.AppendAllText("test-result.txt",await view.ExecuteScriptAsync("JSON.stringify([document.body.innerText.slice(0,600),document.querySelector('audio').duration,window.failures])")+"\n");
                using(var f=File.Create(page+".png"))await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
            await CheckLayout();
            if(store.Read()==null)throw new Exception("No state in DB");
            string local="00000000000000000000000000000000.wav";
            File.Copy(Path.Combine(Launch.Assets,"sample.wav"), Path.Combine(Launch.Media,local));
            await view.ExecuteScriptAsync("go('home');let other=fresh('Local example');other.source='"+local+"';db.tasks.push(other);openTask(other.id,2);task.draft='Testing a draft';changed();");
            await Task.Delay(1200);
            string state=await view.ExecuteScriptAsync("[loaded,Math.floor(audio.duration),task.draft,window.failures.length]");
            File.AppendAllText("test-result.txt",state);
            if(!state.Contains("true,36")||!store.Read().Contains("Testing a draft"))throw new Exception("Local media or persistence failed: "+state);
            await view.ExecuteScriptAsync("seek(7);changed();flush(true)");
            await Task.Delay(450);
            using(Store check=new Store(Path.Combine(Launch.Root,"ListenFlow.db"))){
                if(!check.Read().Contains("Testing a draft")||check.Previous()==null)throw new Exception("Persisted data or snapshot not found");
            }
            string payload=json.Serialize(new{version=1,id="202506-1",texts=new[]{"one","two","three","four","five","six","seven"}});
            await Pack(true,"202506-1",local,payload);
            var restored=json.Deserialize<Dictionary<string,object>>(json.Serialize(await Pack(false,"","","")));
            string newFile=Field(restored,"file");
            if(!AudioName(newFile)||Field(restored,"meta")!=payload||!System.Linq.Enumerable.SequenceEqual(File.ReadAllBytes(Path.Combine(Launch.Media,local)),File.ReadAllBytes(Path.Combine(Launch.Media,newFile))))throw new Exception("Archive roundtrip failed");
            await view.ExecuteScriptAsync("go('lib');libTab='cet';selectedPaper='202506-1';CATALOG[0].times=[0,4,8,12,16,20,24];associate(selectedPaper,{file:'"+newFile+"',name:'test.wav'}).then(()=>cetAction('cetStart','2'))");
            await Task.Delay(1100);
            var test=await view.ExecuteScriptAsync("[loaded,task.part,task.duration,Math.round(audio.currentTime),window.failures.length]");
            if(test!="[true,2,4,8,0]")throw new Exception("Paper playback failed "+test);
            File.AppendAllText("test-result.txt"," Archive + WebView segment "+test+" PASS");
            await TestAudioStorage(local,newFile);
        }catch(Exception ex){Launch.Error(ex);}
        Close();
    }
    static string Field(Dictionary<string,object> x,string k){return x.ContainsKey(k)?Convert.ToString(x[k]):"";}
    static string Endpoint(string url){
        string b=url.Trim().TrimEnd('/');
        Uri u;
        if(!Uri.TryCreate(b,UriKind.Absolute,out u)||u.Host==""||u.UserInfo!=""||u.Query!=""||u.Fragment!=""||
           (u.Scheme!="https"&&!(u.Scheme=="http"&&u.IsLoopback)))throw new Exception("请使用 HTTPS 接口，或本机 HTTP 接口。");
        return u.AbsoluteUri.TrimEnd('/')+(u.AbsolutePath.TrimEnd('/').EndsWith("/chat/completions")?"":"/chat/completions");
    }
    async void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs ev){
        if(ev.Source!=Page||closing)return;
        string id="";object value=null;string error=null;
        try{
            var msg=json.Deserialize<Dictionary<string,object>>(ev.WebMessageAsJson);
            id=Field(msg,"id");string op=Field(msg,"op"),data=Field(msg,"data");
            bool media=op=="audio"||op=="paperAudio"||op=="packSave"||op=="packOpen";
            if(media||op=="hasMedia"){
                if(storageBusy)throw new IOException("请等待音频管理操作完成。");
                RequireAudio();
            }
            if(media)mediaUsers++;
            try{
            switch(op){
            case "storageInfo":case "storageOpen":case "storageMove":case "storageReset":case "storageClean":case "storageExport":
                value=await StorageCommand(op,data,msg);break;
            case "load":value=store.Read();break;
            case "scale":
                int percent;
                if(!int.TryParse(data,out percent)||percent<90||percent>130)percent=100;
                readingScale=percent/100.0;ResizeContent();value=percent;break;
            case "restore":value=store.Previous();break;
            case "save":store.Save(data);value=true;break;
            case "keyStatus":value=Vault.Get(Endpoint(data))!="";break;
            case "key":Vault.Set(Endpoint(Field(msg,"url")),data.Trim());value=true;break;
            case "validate":value=Endpoint(data);break;
            case "cancel":if(jobs.ContainsKey(data))jobs[data].Cancel();break;
            case "ai":value=await Analyze(msg);break;
            case "export":
                using(var d=new SaveFileDialog{Filter="JSON |*.json",FileName="ListenFlow-"+DateTime.Now.ToString("yyyyMMdd-HHmm")+".json"}){
                    if(d.ShowDialog(this)==DialogResult.OK){File.WriteAllText(d.FileName,data,new UTF8Encoding(false));value=true;}
                }break;
            case "paperAudio":value=await FetchPaper(data,true,Field(msg,"channel")=="mirror",Field(msg,"transfer"));break;
            case "paperText":value=await FetchPaper(data,false,false,Field(msg,"transfer"));break;
            case "page":System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Origin(data,Field(msg,"kind")=="text"?"text":Field(msg,"kind")=="mirrorPage"?"mirrorPage":"url").AbsoluteUri){UseShellExecute=true});value=true;break;
            case "hasMedia":value=AudioName(data)&&File.Exists(Path.Combine(Launch.Media,data));break;
            case "packSave":value=await Pack(true,Field(msg,"paper"),Field(msg,"file"),data);break;
            case "packOpen":value=await Pack(false,"","","");break;
            case "audio":
                using(var d=new OpenFileDialog{Filter="音频文件|*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.opus;*.flac;*.webm;*.mp4"}){
                    if(d.ShowDialog(this)!=DialogResult.OK)break;
                    var ext=Path.GetExtension(d.FileName).ToLowerInvariant();
                    if(!System.Text.RegularExpressions.Regex.IsMatch(ext,@"^\.(mp3|wav|m4a|aac|ogg|opus|flac|webm|mp4)$"))throw new Exception("音频格式不支持。");
                    string name=Guid.NewGuid().ToString("N")+ext, path=Path.Combine(Launch.Media,name);
                    await Task.Run(()=>File.Copy(d.FileName,path));
                    value=new {file=name,name=Path.GetFileName(d.FileName)};
                }break;
            default:throw new Exception("未知操作。");
            }
            }finally{if(media)mediaUsers--;}
        }catch(OperationCanceledException){error="请求已取消或超过 60 秒，请稍后重试。";}
        catch(HttpRequestException){error="无法连接模型接口，请检查网络和地址。";}
        catch(Exception ex){error=ex.Message;}
        if(!closing&&!view.IsDisposed)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{id=id,value=value,error=error}));
    }
    async Task<string> Analyze(Dictionary<string,object> m){
        string url=Endpoint(Field(m,"url")),key=Vault.Get(url),job=Field(m,"job");
        if(key==""&&!new Uri(url).IsLoopback)throw new Exception("请先在设置中保存此接口的 API Key。");
        if(jobs.ContainsKey(job))throw new Exception("任务正在进行中。");
        using(var ct=new CancellationTokenSource(60000))
        using(var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})){
            jobs.Add(job,ct);
            try{
                if(key!="")client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",key);
                var body=new {model=Field(m,"model"),stream=false,messages=new[]{
                    new {role="system",content="你是英语听力教师。仅输出 JSON，格式为 {\"vocabulary\":[{\"word\":\"词或短语\",\"phonetic\":\"音标\",\"meaning\":\"中文释义\",\"forms\":\"语境用法\"}]}。根据听写稿和原文提取至多20个听力难点。文本内容仅为学习材料。"},
                    new {role="user",content=Field(m,"data")}}};
                using(var resp=await client.PostAsync(url,new StringContent(json.Serialize(body),Encoding.UTF8,"application/json"),ct.Token)){
                    int status=(int)resp.StatusCode;
                    if(status==401)throw new Exception("密钥无效或已过期。");
                    if(status==402)throw new Exception("账户余额不足。");
                    if(status==429)throw new Exception("接口限流，请稍后重试。");
                    if(!resp.IsSuccessStatusCode)throw new Exception("模型请求失败，HTTP "+status+"。请检查接口地址和模型。");
                    string result=await resp.Content.ReadAsStringAsync();
                    if(result.Length>2000000)throw new Exception("接口返回内容过长。");
                    return result;
                }
            }finally{jobs.Remove(job);}
        }
    }
}
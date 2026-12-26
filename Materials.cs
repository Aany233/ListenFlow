using System;
using System.IO;
using System.Net;
using System.Text;
using System.Linq;
using System.Net.Http;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Windows.Forms;
using System.IO.Compression;

partial class Shell {
    Dictionary<string,object> Paper(string id){
        using(var f=typeof(Launch).Assembly.GetManifestResourceStream("catalog.js"))
        using(var sr=new StreamReader(f)){
            string src=sr.ReadToEnd().Trim().TrimEnd(';');
            var entries=json.Deserialize<Dictionary<string,object>[]>(src.Substring(src.IndexOf('[')));
            var item=entries.FirstOrDefault(x=>Field(x,"id")==id);
            if(item==null)throw new Exception("找不到所选试卷。");
            return item;
        }
    }
    Uri Origin(string id,string kind){
        var url=new Uri(Field(Paper(id),kind));
        if(url.Scheme!="https"||!(url.Host=="eol.nju.edu.cn"||url.Host=="jlshdsdk.github.io"||url.Host=="www.eduaah.com"))throw new Exception("不支持的来源。");
        return url;
    }
    static bool AudioName(string name){
        return Regex.IsMatch(name,@"\A[0-9a-f]{32}\.(mp3|wav|m4a|aac|ogg|opus|flac|webm|mp4)\z",RegexOptions.CultureInvariant);
    }
    static string TextOnly(string s){
        if(s.IndexOf('<')<0)return s;
        var t=TimeSpan.FromSeconds(2);
        s=Regex.Replace(s,@"<(script|style|noscript|svg)\b[^>]*>[\s\S]*?</\1\s*>"," ",RegexOptions.IgnoreCase,t);
        s=Regex.Replace(s,@"</?(p|br|div|summary|details|article|li|section|h[1-6]|tr)\b[^>]*>","\n",RegexOptions.IgnoreCase,t);
        return WebUtility.HtmlDecode(Regex.Replace(s,@"<[^>]+>","",RegexOptions.None,t));
    }
    static async Task CopyBounded(Stream input,Stream output,long limit,CancellationToken ct){
        byte[] buf=new byte[65536];int n;
        while((n=await input.ReadAsync(buf,0,buf.Length,ct))>0){
            limit-=n;if(limit<0)throw new IOException("文件超出允许大小。");
            await output.WriteAsync(buf,0,n,ct);
        }
    }
    async Task<object> Pack(bool save,string id,string file,string payload){
        if(save){
            Paper(id);
            if(!AudioName(file))throw new IOException("请先关联本地音频。");
            var src=Path.Combine(Launch.Media,file);
            if(!File.Exists(src)||new FileInfo(src).Length>300L*1024*1024)throw new IOException("音频缺失或超过 300 MB。");
            using(var d=new SaveFileDialog{Filter="ListenFlow |*.lfpack",FileName="CET6-"+id+".lfpack"}){
                if(Launch.Test)d.FileName=Path.Combine(Launch.Root,"trial.lfpack");
                else if(d.ShowDialog(this)!=DialogResult.OK)return null;
                var path=d.FileName;var tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
                try{
                    await Task.Run(()=>{
                        using(var fs=new FileStream(tmp,FileMode.CreateNew))
                        using(var z=new ZipArchive(fs,ZipArchiveMode.Create)){
                            using(var sw=new StreamWriter(z.CreateEntry("lesson.json").Open(),new UTF8Encoding(false)))sw.Write(payload);
                            using(var a=z.CreateEntry("audio"+Path.GetExtension(file),CompressionLevel.NoCompression).Open())
                            using(var b=File.OpenRead(src))b.CopyTo(a);
                        }
                    });
                    if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
                    return true;
                }finally{if(File.Exists(tmp))File.Delete(tmp);}
            }
        }
        using(var d=new OpenFileDialog{Filter="ListenFlow |*.lfpack"}){
            if(Launch.Test)d.FileName=Path.Combine(Launch.Root,"trial.lfpack");
            else if(d.ShowDialog(this)!=DialogResult.OK)return null;
            using(var fs=File.OpenRead(d.FileName))
            using(var z=new ZipArchive(fs,ZipArchiveMode.Read)){
                var lesson=z.GetEntry("lesson.json");
                var item=z.Entries.FirstOrDefault(x=>Regex.IsMatch(x.FullName,@"\Aaudio\.(mp3|wav|m4a|aac|ogg|opus|flac|webm|mp4)\z"));
                if(lesson==null||item==null||z.Entries.Count!=2)throw new IOException("资源包不完整。");
                using(var s=lesson.Open())
                using(var m=new MemoryStream()){
                    await CopyBounded(s,m,3000000,CancellationToken.None);
                    payload=Encoding.UTF8.GetString(m.ToArray());
                    Paper(Field(json.Deserialize<Dictionary<string,object>>(payload),"id"));
                }
                string name=Guid.NewGuid().ToString("N")+Path.GetExtension(item.FullName);
                string path=Path.Combine(Launch.Media,name);
                try{
                    using(var s=item.Open())
                    using(var f=File.Create(path))await CopyBounded(s,f,300L*1024*1024,CancellationToken.None);
                }catch{if(File.Exists(path))File.Delete(path);throw;}
                return new {file=name,meta=payload};
            }
        }
    }
}
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Security.Cryptography;
using Microsoft.Web.WebView2.Core;

// Only app-generated filenames are managed. Keep the database and location
// setting in LocalAppData, even when the user moves the audio to another disk.
partial class Shell {
    static string DefaultAudio {get{return Path.Combine(Launch.Root,"Audio");}}
    static string LocationFile {get{return Path.Combine(Launch.Root,"audio-location.txt");}}
    static bool SameDir(string a,string b){
        return String.Equals(Path.GetFullPath(a).TrimEnd('\\'),Path.GetFullPath(b).TrimEnd('\\'),StringComparison.OrdinalIgnoreCase);
    }
    internal static string LoadLocation(){
        if(!File.Exists(LocationFile)){
            Directory.CreateDirectory(DefaultAudio);
            return DefaultAudio;
        }
        string path=File.ReadAllText(LocationFile).Trim();
        if(!Path.IsPathRooted(path)||path.StartsWith(@"\\")||path!=Path.GetFullPath(path))
            throw new IOException("音频位置配置无效。请检查 "+LocationFile);
        return path;
    }
    static void SaveLocation(string path){
        string tmp=LocationFile+"."+Guid.NewGuid().ToString("N");
        try{
            File.WriteAllText(tmp,path);
            if(File.Exists(LocationFile))File.Replace(tmp,LocationFile,null);
            else File.Move(tmp,LocationFile);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    static void RequireAudio(){
        if(!Directory.Exists(Launch.Media))throw new IOException("音频目录不可用，请连接原磁盘或恢复目录后重试。已有记录已保留。");
    }
    void MapAudio(string path){
        view.CoreWebView2.SetVirtualHostNameToFolderMapping("audio.listenflow.test",path,CoreWebView2HostResourceAccessKind.Allow);
    }
    static FileInfo[] ManagedAudio(){
        RequireAudio();
        return new DirectoryInfo(Launch.Media).GetFiles().Where(f=>AudioName(f.Name)&&
            (f.Attributes&FileAttributes.ReparsePoint)==0).OrderByDescending(f=>f.LastWriteTimeUtc).ToArray();
    }
    static FileInfo GetManaged(string name){
        RequireAudio();
        if(!AudioName(name))throw new IOException("请选择资料库中的音频。");
        var f=new FileInfo(Path.Combine(Launch.Media,name));
        if(!f.Exists||(f.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("找不到该音频，请刷新列表。");
        return f;
    }
    object Inventory(){
        var files=ManagedAudio();
        var retained=store.AudioReferences();
        return new {path=Launch.Media,standard=SameDir(Launch.Media,DefaultAudio),
            files=files.Select(f=>new {file=f.Name,size=f.Length,date=f.LastWriteTime.ToString("yyyy-MM-dd HH:mm"),
                stamp=f.LastWriteTimeUtc.Ticks.ToString(),used=retained.Contains(f.Name)}).ToArray()};
    }
    bool storageBusy;
    int mediaUsers;
    static string SizeLabel(long bytes){
        return bytes<1048576 ? Math.Ceiling(bytes/1024.0)+" KB":(bytes/1048576.0).ToString("0.0")+" MB";
    }
    static string SuggestedName(string label,string ext){
        string name=new string(label.Select(c=>Path.GetInvalidFileNameChars().Contains(c)?' ':c).ToArray()).Trim(' ','.');
        if(name.Length>90)name=name.Substring(0,90).TrimEnd(' ','.');
        if(name.Length==0||System.Text.RegularExpressions.Regex.IsMatch(name,@"(?i)^(con|prn|aux|nul|com\d|lpt\d)(\.|$)"))name="ListenFlow 音频";
        return name+ext;
    }
    async Task<bool> ExportRecording(string file,string label){
        var f=GetManaged(file);
        using(var d=new SaveFileDialog{FileName=SuggestedName(label,f.Extension),Filter="音频文件|*"+f.Extension,OverwritePrompt=true,RestoreDirectory=true}){
            if(d.ShowDialog(this)!=DialogResult.OK)return false;
            string target=d.FileName;
            if(!String.Equals(Path.GetExtension(target),f.Extension,StringComparison.OrdinalIgnoreCase))throw new IOException("请保留原始音频扩展名。");
            if(SameDir(Path.GetDirectoryName(target),Launch.Media))throw new IOException("请将副本导出到音频库以外的文件夹。");
            await Task.Run(()=>ExportCopy(f,target));
            return true;
        }
    }
    static void ExportCopy(FileInfo f,string target){
        string tmp=Path.Combine(Path.GetDirectoryName(target),Guid.NewGuid().ToString("N")+".part");
        try{
            File.Copy(f.FullName,tmp,false);
            if(File.Exists(target))File.Replace(tmp,target,null);else File.Move(tmp,target);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    // A held read handle prevents writes or removal until all files have
    // been verified and the new location has been committed.
    static void CopyChecked(FileStream src,string target,List<string> created){
        using(var dst=new FileStream(target,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None))
        using(var sha=SHA256.Create()){
            created.Add(target);
            src.CopyTo(dst);dst.Flush(true);
            src.Position=dst.Position=0;
            if(!sha.ComputeHash(src).SequenceEqual(sha.ComputeHash(dst)))throw new IOException("音频校验失败。");
        }
    }
    async Task<string> MigrateAudio(string target,bool ask){
        string origin=Launch.Media;
        var files=ManagedAudio();
        target=Path.GetFullPath(target);
        if(SameDir(target,origin))return "当前已使用这个目录";
        if(target.StartsWith(@"\\")||target.StartsWith(origin.TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase))
            throw new IOException("请选择当前音频库以外的本地目录。");
        if(Directory.Exists(target)&&((File.GetAttributes(target)&FileAttributes.ReparsePoint)!=0||Directory.EnumerateFileSystemEntries(target).Any()))
            throw new IOException("目标音频目录非空或为链接。请选择其他位置，已有文件未改动。");
        long bytes=files.Sum(f=>f.Length);
        var disk=new DriveInfo(Path.GetPathRoot(target));
        if(disk.DriveType!=DriveType.Fixed&&disk.DriveType!=DriveType.Removable)throw new IOException("请选择本地磁盘。");
        if(disk.AvailableFreeSpace<bytes)throw new IOException("目标磁盘空间不足，至少需要 "+SizeLabel(bytes)+"。");
        if(ask&&MessageBox.Show(this,"将 "+files.Length+" 个文件（"+SizeLabel(bytes)+"）迁移到\n"+target+
            "\n\n复制并校验成功后，原目录中的对应文件将被移除。以后的下载和导入也会保存到这里。","更改音频目录",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)!=DialogResult.OK)return null;
        Directory.CreateDirectory(target);
        var held=new List<FileStream>();
        var copies=new List<string>();
        bool committed=false;
        int left=0;
        var progress=new Progress<int>(i=>{
            if(!closing&&storageBusy)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{storageProgress=i,total=files.Length}));
        });
        try{
            await Task.Run(()=>{
                string probe=Path.Combine(target,Guid.NewGuid().ToString("N")+".tmp");
                using(File.Create(probe,1,FileOptions.DeleteOnClose)){}
                foreach(var f in files){
                    var handle=File.Open(f.FullName,FileMode.Open,FileAccess.Read,FileShare.Read);
                    held.Add(handle);
                    string dst=Path.Combine(target,f.Name);
                    if(File.Exists(dst))throw new IOException("目标目录中出现同名文件。");
                    CopyChecked(handle,dst,copies);
                    File.SetLastWriteTimeUtc(dst,f.LastWriteTimeUtc);
                    ((IProgress<int>)progress).Report(copies.Count);
                }
            });
            foreach(string path in copies){
                if(!File.Exists(path))throw new IOException("无法确认目标文件，原音频已保留。");
            }
            MapAudio(target);
            try{SaveLocation(target);}catch{MapAudio(origin);throw;}
            Launch.Media=target;committed=true;
        }finally{
            foreach(var s in held)s.Dispose();
            if(!committed)foreach(var p in copies)try{File.Delete(p);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
        foreach(var f in files){
            try{
                var old=new FileInfo(f.FullName);
                var dest=new FileInfo(Path.Combine(target,f.Name));
                if(dest.Exists&&dest.Length==f.Length&&old.Length==f.Length&&old.LastWriteTimeUtc==f.LastWriteTimeUtc)old.Delete();else left++;
            }catch(IOException){left++;}catch(UnauthorizedAccessException){left++;}
        }
        return left>0?"迁移成功，原目录仍有 "+left+" 个副本未移除。":"已更改位置，迁移了 "+files.Length+" 个音频文件";
    }
    async Task<object> StorageCommand(string op,string data,Dictionary<string,object> msg){
        if(storageBusy||mediaUsers!=0)throw new IOException("正在处理音频，请稍后重试。");
        storageBusy=true;
        try{
            if(op=="storageInfo"){
                try{return Inventory();}catch(Exception ex){return new {path=Launch.Media,error=ex.Message};}
            }
            RequireAudio();
            if(op=="storageOpen"){
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Launch.Media){UseShellExecute=true});
                return true;
            }
            if(op=="storageExport")return await ExportRecording(data,Field(msg,"label"));
            if(op=="storageClean"){
                var file=GetManaged(data);
                if(store.AudioReferences().Contains(data)||file.LastWriteTimeUtc.Ticks.ToString()!=Field(msg,"stamp"))
                    throw new IOException("音频状态已变化，已取消清理。请刷新后重试。");
                if(MessageBox.Show(this,"永久删除这个未关联的音频副本？\n\n"+file.Name+"\n"+SizeLabel(file.Length)+"  ·  "+file.LastWriteTime+
                    "\n\n删除后无法撤销。如需保留，请先导出。","清理音频",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return false;
                DeleteUnused(data,Field(msg,"stamp"));return true;
            }
            if(op=="storageReset")return await MigrateAudio(DefaultAudio,!Launch.Test);
            if(op=="storageMove"){
                if(Launch.Test)return await MigrateAudio(Path.Combine(Launch.Root,"测试 目录","ListenFlow Audio"),false);
                using(var picker=new FolderBrowserDialog{Description="选择存放位置。将在此位置新建「ListenFlow Audio」专用文件夹。"}){
                    if(picker.ShowDialog(this)!=DialogResult.OK)return null;
                    return await MigrateAudio(Path.Combine(picker.SelectedPath,"ListenFlow Audio"),true);
                }
            }
            throw new IOException("无法识别存储操作。");
        }finally{storageBusy=false;}
    }
    void DeleteUnused(string name,string stamp){
        var f=GetManaged(name);
        if(store.Read()==null||store.AudioReferences().Contains(name)||f.LastWriteTimeUtc.Ticks.ToString()!=stamp)
            throw new IOException("仍在使用或文件已变化，已取消清理。");
        f.Delete();
    }
}
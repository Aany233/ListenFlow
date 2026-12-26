using System;
using System.IO;
using System.Threading.Tasks;
using System.Linq;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;

partial class Shell {
    async Task CheckMigrationUI(string action,string target){
        await view.ExecuteScriptAsync("window.beforeStorageTest=true;action('"+action+"')");
        for(int i=0;i<80;i++){
            await Task.Delay(100);
            if(SameDir(Launch.Media,target)&&await view.ExecuteScriptAsync("!window.beforeStorageTest&&document.querySelector('#storagePanel .diskPath')?.textContent==="+json.Serialize(target))=="true"){
                File.AppendAllText("storage-test.txt",action+" PASS"+Environment.NewLine);
                return;
            }
        }
        throw new Exception("Migration did not reload "+action+" "+await view.ExecuteScriptAsync("[window.failures,document.body.innerText.slice(-330)]"));
    }
    async Task TestAudioStorage(string local,string exam){
        if(!Launch.Test||!SameDir(Launch.Media,DefaultAudio))throw new Exception("Unexpected test directory");
        await view.ExecuteScriptAsync("go('settings');flush(true)");
        await Task.Delay(500);
        var home=Launch.Media;
        // Independent database: a snapshot-only source and a recycled task must both be protected.
        string tempDb=Path.Combine(Launch.Root,"snapshot-check.db");
        using(var previous=new Store(tempDb)){previous.Save(json.Serialize(new{papers=new[]{new{source=exam}}}));}
        using(var recent=new Store(tempDb)){
            recent.Save(json.Serialize(new{tasks=new[]{new{source=local,deleted=true}}}));
            if(!recent.AudioReferences().SetEquals(new[]{local,exam}))throw new Exception("Snapshot or recycled audio missed");
        }
        string target=Path.Combine(Launch.Root,"测试 目录","ListenFlow Audio");
        string bogus=Path.Combine(home,"your-recording.wav");
        File.WriteAllText(bogus,"untouched");
        // TestTransfers also leaves one unreferenced mock download.
        var free=Guid.NewGuid().ToString("N")+".wav";
        File.Copy(Path.Combine(home,local),Path.Combine(home,free));
        var refs=store.AudioReferences();
        if(SuggestedName("abc/def",".mp3")!="abc def.mp3")throw new Exception("Unsafe export name");
        if(SuggestedName("CON",".wav")!="ListenFlow 音频.wav")throw new Exception("Reserved export name");
        if(!refs.Contains(local)||!refs.Contains(exam)||refs.Contains(free))throw new Exception("Wrong audio references.");
        bool blocked=false;
        try{DeleteUnused(local,GetManaged(local).LastWriteTimeUtc.Ticks.ToString());}catch(IOException){blocked=true;}
        if(!blocked)throw new Exception("Deleted a referenced audio file");
        await view.ExecuteScriptAsync("action('storageList')");
        await Task.Delay(400);
        string rows=await view.ExecuteScriptAsync("[dialog.open,dialog.querySelectorAll('.diskRow').length,dialog.querySelectorAll('[data-act=storageClean]').length,dialog.innerText.includes('六级听力-第一套'),window.failures.length]");
        File.WriteAllText("storage-test.txt",rows+"\n");
        if(rows!="[true,4,2,true,0]")throw new Exception("Audio list " +rows);
        using(var f=File.Create("audio-manager.png"))await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
        await view.ExecuteScriptAsync("dialog.close()");
        var quickExport=await view.ExecuteScriptAsync("libTab='cet';selectedPaper='202506-1';go('lib');action('cetMore');document.querySelector('[data-act=storagePaper]')?.dataset.val");
        if(quickExport!="\"202506-1\"")throw new Exception("Missing exam export "+quickExport);
        await view.ExecuteScriptAsync("dialog.close();go('settings')");
        var output=Path.Combine(Launch.Root,SuggestedName("2025年6月六级听力-第一套",".wav"));
        ExportCopy(GetManaged(exam),output);
        if(!File.ReadAllBytes(output).SequenceEqual(File.ReadAllBytes(Path.Combine(home,exam))))throw new Exception("Export failed");
        Directory.CreateDirectory(target);
        var existing=Path.Combine(target,"existing");
        File.WriteAllText(existing,"existing");
        blocked=false;
        try{await MigrateAudio(target,false);}catch(IOException){blocked=true;}
        if(!blocked||!SameDir(home,Launch.Media)||File.ReadAllText(existing)!="existing")throw new Exception("Nonempty directory accepted");
        File.Delete(existing);
        blocked=false;
        using(var handle=File.Open(Path.Combine(home,local),FileMode.Open,FileAccess.Read,FileShare.None)){
            try{await MigrateAudio(target,false);}catch(IOException){blocked=true;}
        }
        if(!blocked||Directory.GetFiles(target).Length!=0||!SameDir(home,LoadLocation()))throw new Exception("Failed rollback");
        var count=ManagedAudio().Length;
        await CheckMigrationUI("storageMove",target);
        if(!SameDir(LoadLocation(),target)||!File.Exists(bogus)||ManagedAudio().Length!=count||File.Exists(Path.Combine(home,local)))throw new Exception("Move error");
        // A never-played filename ensures success cannot come from a cached resource.
        await view.ExecuteScriptAsync("window.storagePlay='waiting';checkAudio('"+free+"').then(d=>window.storagePlay=Math.floor(d)).catch(e=>window.storagePlay=e.message)");
        for(int i=0;i<36;i++){
            if(await view.ExecuteScriptAsync("window.storagePlay")=="36")break;
            await Task.Delay(150);
        }
        if(await view.ExecuteScriptAsync("window.storagePlay")!="36")throw new Exception("Playback after migration failed");
        blocked=false;
        try{DeleteUnused(free,"stale");}catch(IOException){blocked=true;}
        if(!blocked)throw new Exception("Stale delete");
        DeleteUnused(free,GetManaged(free).LastWriteTimeUtc.Ticks.ToString());
        if(ManagedAudio().Length!=count-1)throw new Exception("Unused cleanup failed");
        File.Delete(bogus);
        await CheckMigrationUI("storageReset",home);
        if(!SameDir(LoadLocation(),home)||!File.Exists(Path.Combine(home,exam)))throw new Exception("Reset failed");
        File.AppendAllText("storage-test.txt","Inventory, export, conflict, rollback, move, playback, cleanup and restore PASS");
    }
}
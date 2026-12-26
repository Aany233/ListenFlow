using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
using System.ComponentModel;

// One transactional JSON document, with a daily restore point and explicit format version.
sealed class Store : IDisposable {
    IntPtr db;
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_open16(string path,out IntPtr db);
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_close(IntPtr db);
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_prepare16_v2(IntPtr db,string sql,int len,out IntPtr st,IntPtr tail);
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_bind_text16(IntPtr st,int i,string value,int n,IntPtr release);
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_step(IntPtr st);
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl)] static extern IntPtr sqlite3_column_text16(IntPtr st,int col);
    [DllImport("winsqlite3.dll",CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_finalize(IntPtr st);
    public Store(string path){
        Check(sqlite3_open16(path,out db));
        Query("CREATE TABLE IF NOT EXISTS library(id TEXT PRIMARY KEY, data TEXT NOT NULL)");
        var now=DateTime.Today;
        var locale=System.Globalization.CultureInfo.InvariantCulture;
        Query("INSERT OR IGNORE INTO library SELECT ?,data FROM library WHERE id='current'",now.ToString("yyyy-MM-dd",locale));
        Query("DELETE FROM library WHERE id!='current' AND id<?",now.AddDays(-14).ToString("yyyy-MM-dd",locale));
    }
    static void Check(int n){if(n!=0)throw new IOException("数据库操作失败 ("+n+")，请检查磁盘空间和目录权限。");}
    string Query(string sql,params string[] args){
        IntPtr st; Check(sqlite3_prepare16_v2(db,sql,-1,out st,IntPtr.Zero));
        try {
            for(int i=0;i<args.Length;i++) Check(sqlite3_bind_text16(st,i+1,args[i],-1,new IntPtr(-1)));
            int s=sqlite3_step(st);
            if(s==100)return Marshal.PtrToStringUni(sqlite3_column_text16(st,0));
            if(s!=101)Check(s);
            return null;
        }finally{sqlite3_finalize(st);}
    }
    public void Save(string data){Query("INSERT OR REPLACE INTO library VALUES('current',?)",data);}
    public string Read(){return Query("SELECT data FROM library WHERE id='current'");}
    public string Previous(){return Query("SELECT data FROM library WHERE id!='current' ORDER BY id DESC LIMIT 1");}
    // Include recycled tasks, full exam recordings and every retained restore point.
    public System.Collections.Generic.HashSet<string> AudioReferences(){
        var refs=new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
        IntPtr st;
        const string sql="SELECT data FROM library";
        Check(sqlite3_prepare16_v2(db,sql,-1,out st,IntPtr.Zero));
        try{
            int result;
            while((result=sqlite3_step(st))==100){
                string raw=Marshal.PtrToStringUni(sqlite3_column_text16(st,0));
                foreach(System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(raw,
                    @"[0-9a-fA-F]{32}\.[a-zA-Z0-9]+"))refs.Add(m.Value);
            }
            if(result!=101)Check(result);
            return refs;
        }finally{sqlite3_finalize(st);}
    }
    public void Dispose(){if(db!=IntPtr.Zero)sqlite3_close(db);db=IntPtr.Zero;}
}

static class Vault {
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct Credential {
        public uint flags,type; public string name,comment; public long written;
        public uint size;public IntPtr blob;public uint persist,count;public IntPtr attributes;public string alias,user;
    }
    [DllImport("advapi32.dll",EntryPoint="CredReadW",SetLastError=true,CharSet=CharSet.Unicode)] static extern bool Read(string name,uint type,uint flags,out IntPtr ptr);
    [DllImport("advapi32.dll",EntryPoint="CredWriteW",SetLastError=true,CharSet=CharSet.Unicode)] static extern bool Write(ref Credential credential,uint flags);
    [DllImport("advapi32.dll",EntryPoint="CredDeleteW",SetLastError=true,CharSet=CharSet.Unicode)] static extern bool Delete(string name,uint type,uint flags);
    [DllImport("advapi32.dll")] static extern void CredFree(IntPtr ptr);
    static string Target(string endpoint){return "ListenFlow/v4/"+endpoint;}
    public static string Get(string url){
        IntPtr p;
        if(!Read(Target(url),1,0,out p))return "";
        try{Credential c=(Credential)Marshal.PtrToStructure(p,typeof(Credential));return Marshal.PtrToStringUni(c.blob,(int)c.size/2);}
        finally{CredFree(p);}
    }
    public static void Set(string url,string key){
        if(key==""){if(!Delete(Target(url),1,0)&&Marshal.GetLastWin32Error()!=1168)throw new Win32Exception();return;}
        if(key.Length>1200)throw new Exception("密钥过长。");
        Credential c=new Credential{type=1,name=Target(url),user="ListenFlow",size=(uint)(key.Length*2),blob=Marshal.StringToCoTaskMemUni(key),persist=2};
        try{if(!Write(ref c,0))throw new Win32Exception();}
        finally{Marshal.ZeroFreeCoTaskMemUnicode(c.blob);}
    }
}
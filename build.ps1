param([string]$Sdk=$env:WEBVIEW2_SDK)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!$Sdk){ $Sdk='C:\Program Files\Microsoft Office\root\Office16\ADDINS\Microsoft Power Query for Excel Integrated\bin' }
$managed=$Sdk
$native=$Sdk
if(Test-Path "$Sdk\lib\net462\Microsoft.Web.WebView2.Core.dll"){
 $managed="$Sdk\lib\net462"
 $native="$Sdk\runtimes\win-x64\native"
}
. (Join-Path $PSScriptRoot 'icon.ps1')
$build=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/out:ListenFlow-4.0-Alpha3.3.exe','/win32icon:app.ico','/r:System.IO.Compression.dll','/r:System.Net.Http.dll','/r:System.Web.Extensions.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll')
foreach($n in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'){$build+="/r:$managed\$n";$build+="/resource:$managed\$n,$n"}
$build+="/resource:$native\WebView2Loader.dll,WebView2Loader.dll"
Get-ChildItem ui -File | ForEach-Object {$build+="/resource:$($_.FullName),$($_.Name)"}
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @build App.cs AudioStorage.cs StorageTests.cs Store.cs Materials.cs Transfer.cs TransferTests.cs
if($LASTEXITCODE){throw "Build failed"}
Get-Item .\ListenFlow-4.0-Alpha3.3.exe | Select-Object FullName,Length
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$lines=@(
'Have you seen the new library on campus?',
'Yes, I went there for the first time yesterday.',
'I was surprised by how much natural light came through the windows.',
'The reading rooms are much brighter than they used to be.',
'Did you notice the garden on the roof?',
'It helps keep the building cool during the summer.',
'The university also collects rainwater to keep the plants healthy.',
'I think the library is a great example of how a small change can make a big difference.'
)
$sp=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$voice=$sp.GetInstalledVoices() | Where-Object {$_.VoiceInfo.Culture.Name -like 'en-*'} | Select-Object -First 1
if(!$voice){throw 'English speech voice missing'}
$sp.SelectVoice($voice.VoiceInfo.Name)
$wav=New-Object IO.MemoryStream
$offset=@()
$wav.Write([byte[]]::new(44),0,44)
foreach($line in $lines){
 $offset+=([Math]::Round(($wav.Length-44)/44100,3))
 $file=New-Object IO.MemoryStream
 $sp.SetOutputToAudioStream($file, [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(22050,16,1))
 $sp.Rate=-1
 $sp.Speak($line)
 $sp.SetOutputToNull()
 $file.WriteTo($wav)
 $wav.Write([byte[]]::new(22050),0,22050)
 $file.Dispose()
}
$wav.Position=0
$w=[IO.BinaryWriter]::new($wav)
$w.Write([Text.Encoding]::ASCII.GetBytes('RIFF'))
$w.Write([int]($wav.Length-8))
$w.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt '))
$w.Write([int]16)
$w.Write([int16]1)
$w.Write([int16]1)
$w.Write([int]22050)
$w.Write([int]44100)
$w.Write([int16]2)
$w.Write([int16]16)
$w.Write([Text.Encoding]::ASCII.GetBytes('data'))
$w.Write([int]($wav.Length-44))
[IO.File]::WriteAllBytes("$PSScriptRoot\ui\sample.wav",$wav.ToArray())
$json=@{lines=$lines;times=$offset}|ConvertTo-Json -Compress
[IO.File]::WriteAllText("$PSScriptRoot\ui\sample.js","const SAMPLE=$json;")
$sp.Dispose()
$wav.Dispose()
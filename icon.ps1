# Build an ICO with native small sizes. Keep straight alpha and a 32-bit DIB for small-icon shell clients.
Add-Type -AssemblyName System.Drawing
$source=[Drawing.Bitmap]::new((Join-Path $PSScriptRoot 'brand.png'))
$sizes=@(16,20,24,28,32,40,48,64,96,128,256)
$entries=@()
foreach($n in $sizes) {
    $dest=[Drawing.Bitmap]::new($n,$n,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g=[Drawing.Graphics]::FromImage($dest)
    $g.CompositingQuality='HighQuality'
    $g.InterpolationMode='HighQualityBicubic'
    $g.PixelOffsetMode='HighQuality'
    $g.DrawImage($source,0,0,$n,$n)
    $g.Dispose()
    $buf=[IO.MemoryStream]::new()
    if($n -ge 96) {
        $dest.Save($buf,[Drawing.Imaging.ImageFormat]::Png)
        if($n -eq 256){[IO.File]::WriteAllBytes("$PSScriptRoot\ui\logo.png",$buf.ToArray())}
    }else{
        $bw=[IO.BinaryWriter]::new($buf)
        $bw.Write([int]40);$bw.Write([int]$n);$bw.Write([int]($n*2))
        $bw.Write([uint16]1);$bw.Write([uint16]32)
        $bw.Write([int]0);$bw.Write([int]($n*$n*4));$bw.Write([byte[]]::new(16))
        $stride=[int]([Math]::Ceiling($n/32)*4)
        $mask=[byte[]]::new($stride*$n)
        for($y=$n-1;$y -ge 0;$y--){
            for($x=0;$x -lt $n;$x++){
                $c=$dest.GetPixel($x,$y)
                $bw.Write($c.ToArgb())
                if(!$c.A){
                    $idx=($n-1-$y)*$stride+[Math]::Floor($x/8)
                    $mask[$idx]=$mask[$idx] -bor (128 -shr ($x%8))
                }
            }
        }
        $bw.Write($mask)
    }
    $entries+=,($buf.ToArray())
    $dest.Dispose()
    $buf.Dispose()
}
$source.Dispose()
$out=[IO.BinaryWriter]::new([IO.File]::Create("$PSScriptRoot\app.ico"))
$out.Write([uint16]0);$out.Write([uint16]1);$out.Write([uint16]$sizes.Count)
$offset=6+$sizes.Count*16
for($i=0;$i -lt $sizes.Count;$i++){
    $side=[byte]($sizes[$i]%256)
    $out.Write($side);$out.Write($side);$out.Write([uint16]0)
    $out.Write([uint16]1);$out.Write([uint16]32)
    $out.Write([int]$entries[$i].Length);$out.Write([int]$offset)
    $offset+=$entries[$i].Length
}
foreach($entry in $entries){$out.Write([byte[]]$entry)}
$out.Dispose()
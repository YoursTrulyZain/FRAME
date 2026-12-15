$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationCore,WindowsBase
$frame=Join-Path $PSScriptRoot '../Frame'
$html=Get-Content (Join-Path $frame 'ui/index.html') -Raw
$path=[regex]::Match($html,'<svg class="monogram".*?d="(M[^"]+)"').Groups[1].Value
if (!$path) {throw 'Missing FRAME monogram'}
$mark=[Windows.Media.Geometry]::Parse($path)
$tile=[Windows.Media.LinearGradientBrush]::new([Windows.Media.Color]'#2b1e28',[Windows.Media.Color]'#070608',65)
$pink=[Windows.Media.LinearGradientBrush]::new([Windows.Media.Color]'#fe72b7',[Windows.Media.Color]'#f72a86',51)
$images=[Collections.Generic.List[byte[]]]::new()
$sizes=16,20,24,32,40,48,64,96,128,256
foreach ($size in $sizes) {
    $visual=[Windows.Media.DrawingVisual]::new()
    $dc=$visual.RenderOpen()
    $dc.PushTransform([Windows.Media.ScaleTransform]::new($size/100,$size/100))
    $dc.DrawRoundedRectangle($tile,$null,[Windows.Rect]::new(0,0,100,100),21,21)
    $dc.PushTransform([Windows.Media.TranslateTransform]::new(12,11))
    $dc.PushTransform([Windows.Media.ScaleTransform]::new(.81,.81))
    $dc.DrawGeometry($pink,$null,$mark)
    $dc.Close()
    $bitmap=[Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bitmap.Render($visual)
    $png=[Windows.Media.Imaging.PngBitmapEncoder]::new()
    $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
    $stream=[IO.MemoryStream]::new()
    $png.Save($stream)
    $images.Add($stream.ToArray())
    $stream.Dispose()
}
$file=[IO.BinaryWriter]::new([IO.File]::Create((Join-Path $frame 'Frame.ico')))
try {
    $file.Write([uint16]0)
    $file.Write([uint16]1)
    $file.Write([uint16]$sizes.Count)
    $offset=6+16*$sizes.Count
    for ($i=0;$i -lt $sizes.Count;$i++) {
        $file.Write([byte]($sizes[$i]%256))
        $file.Write([byte]($sizes[$i]%256))
        $file.Write([uint16]0)
        $file.Write([uint16]1)
        $file.Write([uint16]32)
        $file.Write($images[$i].Length)
        $file.Write($offset)
        $offset+=$images[$i].Length
    }
    foreach ($image in $images) {$file.Write($image)}
} finally {$file.Dispose()}

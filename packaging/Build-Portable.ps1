param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [Parameter(Mandatory)][string]$Output
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$folder = Join-Path $Output 'FRAME'
$zip = Join-Path $Output 'FRAME-Windows-x64.zip'
if ((Test-Path -LiteralPath $folder) -or (Test-Path -LiteralPath $zip)) {
    throw 'Choose a clean output directory to avoid including stale files.'
}
dotnet publish "$repo/Frame/Frame.csproj" -c Release -r win-x64 --self-contained true -o $folder "-p:Version=$Version" -p:DebugType=None -p:DebugSymbols=false
if ($LASTEXITCODE) { throw 'Desktop publish failed.' }

Copy-Item -LiteralPath "$PSScriptRoot/START HERE.txt" -Destination $folder
$assembly = [Reflection.AssemblyName]::GetAssemblyName("$folder/Frame.dll")
if ($assembly.Version.ToString(3) -ne $Version) { throw 'Assembly version mismatch.' }
foreach ($file in 'Frame.exe','coreclr.dll','WebView2Loader.dll','ui/index.html','ui/updates.js','ui/flower.mp4','VolumeControl/page-audio-hook.js','VolumeControl/bridge.js','uBOL.zip',
    'ui/appearance.js','ui/appearance.css',
    'ui/tvmaze.json','ui/film-archive.gz','ui/archive-worker.js','ui/CATALOGUE-CREDITS.md','ui/sites.json','ui/directory.js','ui/window.js','ui/window.css','ui/directory.css') {
    if (!(Test-Path -LiteralPath "$folder/$file" -PathType Leaf)) { throw "Missing $file" }
}
[IO.Compression.ZipFile]::CreateFromDirectory($folder,$zip,[IO.Compression.CompressionLevel]::Optimal,$true)
dotnet run --project "$repo/UpdateTests/UpdateTests.csproj" -c Release -- $zip
if ($LASTEXITCODE) { throw 'Updater validation failed.' }
Get-FileHash -LiteralPath $zip -Algorithm SHA256

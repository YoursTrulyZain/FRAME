param([Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_REPOSITORY -ne 'YoursTrulyZain/FRAME' -or $env:GITHUB_REF -ne 'refs/heads/main' -or !$env:GH_TOKEN) {
    throw 'Publishing requires the FRAME main-branch workflow.'
}
$api = "https://api.github.com/repos/$env:GITHUB_REPOSITORY/releases"
$headers = @{Authorization="Bearer $env:GH_TOKEN"; Accept='application/vnd.github+json'}
$tag = "v$Version"
$zip = Get-Item -LiteralPath "$env:RUNNER_TEMP/portable/FRAME-Windows-x64.zip"
$digest = 'sha256:' + (Get-FileHash -LiteralPath $zip.FullName).Hash.ToLowerInvariant()
$commit = $env:GITHUB_SHA
$changes = & "$PSScriptRoot/Get-ReleaseNotes.ps1"
$notes = @"
## What's new

$changes

## Installation

Download **FRAME-Windows-x64.zip** under Assets, extract the entire archive into a writable folder and run Frame.exe. The .NET desktop runtime is included. Microsoft Edge WebView2 is required.

Existing installations can use **Updates → Download update → Restart & install**.

Built from $commit for Windows x64.

SHA-256

    $($digest.Substring(7))
"@
$release = @{
    tag_name=$tag; target_commitish=$commit; name="FRAME $tag - Windows x64 Portable"
    body=$notes; draft=$true; prerelease=$false
}
$payload = $release | ConvertTo-Json
# Resume only a draft for this exact push. Never replace a published asset.
$draft = Invoke-RestMethod -Headers $headers -Uri "$($api)?per_page=100" |
    ForEach-Object { $_ } | Where-Object { $_.draft -and $_.tag_name -eq $tag -and $_.target_commitish -eq $commit } |
    Select-Object -First 1
if ($draft) {
    $draft = Invoke-RestMethod -Headers $headers -Method Patch -Uri "$api/$($draft.id)" -ContentType 'application/json' -Body $payload
} else {
    $draft = Invoke-RestMethod -Headers $headers -Method Post -Uri $api -ContentType 'application/json' -Body $payload
}
if (!$draft.draft -or $draft.target_commitish -ne $commit) { throw 'Unexpected release target.' }
$asset = $draft.assets | Where-Object name -eq $zip.Name
if ($asset -and ($asset.digest -ne $digest -or $asset.state -ne 'uploaded')) {
    Invoke-RestMethod -Headers $headers -Method Delete -Uri "$api/assets/$($asset.id)" | Out-Null
    $asset = $null
}
if (!$asset) {
    $url = "https://uploads.github.com/repos/$env:GITHUB_REPOSITORY/releases/$($draft.id)/assets?name=$($zip.Name)"
    $asset = Invoke-RestMethod -Method Post -Headers $headers -Uri $url -InFile $zip.FullName -ContentType 'application/zip' -TimeoutSec 300
}
if ($asset.digest -ne $digest -or $asset.size -ne $zip.Length -or $asset.state -ne 'uploaded') {
    throw 'GitHub ZIP verification failed. Release left in draft.'
}
$result = Invoke-RestMethod -Method Patch -Uri "$api/$($draft.id)" -Headers $headers -ContentType 'application/json' -Body '{"draft":false,"make_latest":"true"}'
if ($result.draft -or $result.prerelease -or $result.tag_name -ne $tag) { throw 'Release did not publish as expected.' }
"Published [$tag]($($result.html_url)) from $commit" >> $env:GITHUB_STEP_SUMMARY

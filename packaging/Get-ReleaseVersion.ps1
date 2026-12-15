$ErrorActionPreference = 'Stop'
$tags = git tag --list 'v*'
if ($LASTEXITCODE) { throw 'Could not read release tags.' }
$last = $tags | Where-Object { $_ -match '^v\d+\.\d+\.\d+$' } |
    ForEach-Object { [version]$_.Substring(1) } | Sort-Object -Descending | Select-Object -First 1
$project = [xml](Get-Content -LiteralPath "$PSScriptRoot/../Frame/Frame.csproj" -Raw)
$floor = [version]$project.SelectSingleNode('/Project/PropertyGroup/Version').InnerText
if (!$last) { return $floor.ToString(3) }
# Re-running an already published or superseded commit must not roll back users.
$covered = git tag --contains HEAD --list "v$last"
if ($LASTEXITCODE) { throw 'Could not compare release history.' }
if ($covered) { return }
if ($floor -gt $last) { return $floor.ToString(3) }
if ($last.Build -ge 65534) { throw 'Increase the minor version in Frame.csproj.' }
"$($last.Major).$($last.Minor).$($last.Build + 1)"

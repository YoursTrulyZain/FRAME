$ErrorActionPreference = 'Stop'
$previous = git tag --merged HEAD --sort=-version:refname --list 'v*' |
    Where-Object { $_ -match '^v\d+\.\d+\.\d+$' } | Select-Object -First 1
if ($LASTEXITCODE) { throw 'Could not read release tags.' }
$range = if ($previous) { "$previous..HEAD" } else { 'HEAD' }
# Each record starts with the subject. Optional Release-note trailers replace it.
$records = git log --no-merges '--format=%s%x1f%(trailers:key=Release-note,valueonly,unfold,separator=%x1f)' $range --
if ($LASTEXITCODE) { throw 'Could not read the changes for this release.' }
$items = foreach ($record in $records) {
    $parts = $record.Split([char]31, [StringSplitOptions]::RemoveEmptyEntries)
    if ($parts.Count -gt 1) { $parts | Select-Object -Skip 1 }
    elseif ($parts.Count) { $parts[0] }
}
if (!$items) { $items = git log -1 --format=%s }
$bullets = foreach ($item in ($items | Select-Object -Unique)) {
    $line = $item.Trim()
    if ($line.Length -gt 400) { $line = $line.Substring(0,397) + '...' }
    if ($line) { "- $line" }
}
# Leave space in the GitHub release body for setup instructions and the digest.
if ($bullets.Count -gt 100) {
    $bullets = $bullets[0..99] + "- Plus $($bullets.Count - 100) more changes."
}
$bullets -join [Environment]::NewLine

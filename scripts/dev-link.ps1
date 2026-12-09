# Copies every entry of this repo into the Herdr app home for development.
# Herdr's hot reload does not follow junctions/links, so files are copied:
#   mods/<name>/          -> mods/<name>/          (mirrored, Herdr reloads on change)
#   layouts/<name>.json   -> layouts/<name>.json
#   <entry>/shell/        -> shell/<entry>/  (shell hooks, mirrored)
#   keys.json             -> printed, merge it by hand (never overwritten)
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts/dev-link.ps1           # copy once
#   powershell -ExecutionPolicy Bypass -File scripts/dev-link.ps1 -Watch    # copy on every save
#   powershell -ExecutionPolicy Bypass -File scripts/dev-link.ps1 -Remove   # delete the copies
#
# A mod or layout that already exists in the app home and was not put there by
# this script (no .herdr-ntamas marker) is never touched.
param([switch]$Watch, [switch]$Remove)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$appHome = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $HOME '.config\herdr-app' }
if (-not (Test-Path $appHome)) { throw "Herdr app home not found: $appHome" }
$marker = '.herdr-ntamas'
$skip = @('scripts', 'tests', 'docs', '.git', '.github', 'node_modules')

function Get-Entries { Get-ChildItem $repo -Directory | Where-Object { $_.Name -notin $skip } }

function Sync-All {
  foreach ($entry in Get-Entries) {
    $mods = Join-Path $entry.FullName 'mods'
    if (Test-Path $mods) {
      foreach ($mod in Get-ChildItem $mods -Directory) {
        $dest = Join-Path $appHome "mods\$($mod.Name)"
        $item = Get-Item $dest -ErrorAction SilentlyContinue
        if ($item -and $item.LinkType) { cmd /c rmdir "$dest" | Out-Null; $item = $null }
        if ($item -and -not (Test-Path (Join-Path $dest $marker))) { Write-Warning "skip mods\$($mod.Name): exists and is not ours"; continue }
        if ($Remove) { if ($item) { Remove-Item $dest -Recurse -Force; "removed mods\$($mod.Name)" }; continue }
        # /MIR mirrors; /XF keeps files Herdr writes into a mod folder.
        robocopy $mod.FullName $dest /MIR /NJH /NJS /NDL /NP /XF $marker jsconfig.json *.d.ts | Out-Null
        New-Item -ItemType File -Force (Join-Path $dest $marker) | Out-Null
        "synced  mods\$($mod.Name)"
      }
    }
    $layouts = Join-Path $entry.FullName 'layouts'
    if (Test-Path $layouts) {
      foreach ($layout in Get-ChildItem $layouts -File -Filter *.json) {
        $dest = Join-Path $appHome "layouts\$($layout.Name)"
        if ($Remove) { if (Test-Path $dest) { Remove-Item $dest -Force; Remove-Item (Join-Path $appHome "layouts\.$($layout.BaseName).herdr-ntamas") -ErrorAction SilentlyContinue; "removed layouts\$($layout.Name)" }; continue }
        # Herdr writes your arrangement (dragged panels, sizes) into the layout
        # file, so it is only replaced when the repo's copy itself changed.
        $src = Get-Content $layout.FullName -Raw
        $hash = (Get-FileHash $layout.FullName -Algorithm SHA256).Hash
        $stamp = Join-Path $appHome "layouts\.$($layout.BaseName).herdr-ntamas"
        $last = if (Test-Path $stamp) { (Get-Content $stamp -Raw).Trim() } else { $null }
        if (-not (Test-Path $dest) -or $hash -ne $last) {
          [IO.File]::WriteAllText($dest, $src); [IO.File]::WriteAllText($stamp, $hash)
          "synced  layouts\$($layout.Name)"
        }
      }
    }
    # Shell hooks that aren't part of a mod: <entry>/shell/ -> shell/<entry>/
    $shell = Join-Path $entry.FullName 'shell'
    if (Test-Path $shell) {
      $dest = Join-Path $appHome "shell\$($entry.Name)"
      if ((Test-Path $dest) -and -not (Test-Path (Join-Path $dest $marker))) { Write-Warning "skip shell\$($entry.Name): exists and is not ours" }
      elseif ($Remove) { if (Test-Path $dest) { Remove-Item $dest -Recurse -Force; "removed shell\$($entry.Name)" } }
      else {
        robocopy $shell $dest /MIR /NJH /NJS /NDL /NP /XF $marker | Out-Null
        New-Item -ItemType File -Force (Join-Path $dest $marker) | Out-Null
        "synced  shell\$($entry.Name)"
      }
    }
    $keys = Join-Path $entry.FullName 'keys.json'
    if ((Test-Path $keys) -and -not $Remove -and -not $Watch) { "keys    $($entry.Name)\keys.json -> merge into $appHome\keys.json" }
  }
}

Sync-All
if (-not $Watch -or $Remove) { return }

"watching $repo (Ctrl+C to stop)"
$w = New-Object IO.FileSystemWatcher $repo -Property @{ IncludeSubdirectories = $true; EnableRaisingEvents = $true }
while ($true) {
  $r = $w.WaitForChanged([IO.WatcherChangeTypes]::All, 1000)
  if ($r.TimedOut -or $r.Name -match '^(\.git|tests|scripts)\\') { continue }
  Start-Sleep -Milliseconds 150
  Sync-All | Where-Object { $_ -like 'synced*' } | ForEach-Object { "$(Get-Date -Format HH:mm:ss) $_" }
}

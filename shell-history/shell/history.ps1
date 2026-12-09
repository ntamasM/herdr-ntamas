# shell-history for PowerShell (Windows PowerShell 5.1 and PowerShell 7).
#
# Two Warp-like modes for the prompt:
#  1. Next-command prediction: as you type, the rest of the latest matching
#     command from your history shows as dim ghost text. Right arrow (or End)
#     accepts it. This is PSReadLine's own history predictor, so it needs
#     PSReadLine 2.1 or newer; on older versions this part stays off.
#  2. History list: Up arrow on a one-line command opens your history right
#     under the prompt: each command once, newest at the bottom, with how long
#     ago you ran it. Up/Down move (the prompt previews the command), typing
#     filters, Enter runs, Tab or Right arrow puts it in the prompt to edit,
#     Esc puts back what you had.
#
# Times come from a small log this script keeps (shell-history.tsv next to
# PSReadLine's history file), so commands from before you loaded it show none.
#
# Load it from your profile ($PROFILE):
#   $hh = Join-Path $HOME '.config\herdr-app\shell\shell-history\history.ps1'
#   if (Test-Path $hh) { . $hh }
# Works in any terminal, not only Herdr. Needs PSReadLine (loaded by default).

if ((Get-Module PSReadLine) -and $Host.Name -eq 'ConsoleHost') {

  $global:__shHistLog = Join-Path (Split-Path (Get-PSReadLineOption).HistorySavePath) 'shell-history.tsv'

  # --- 1. Next-command prediction --------------------------------------------
  $__shHistOpts = (Get-Command Set-PSReadLineOption).Parameters
  if ($__shHistOpts.ContainsKey('PredictionSource')) {
    try {
      Set-PSReadLineOption -PredictionSource History
      if ($__shHistOpts.ContainsKey('PredictionViewStyle')) { Set-PSReadLineOption -PredictionViewStyle InlineView }
      Set-PSReadLineOption -Colors @{ InlinePrediction = "$([char]27)[38;5;242m" }
    } catch {}
  }
  elseif (-not $env:SHELL_HISTORY_NO_INSTALL -and
          -not (Get-Module -ListAvailable PSReadLine | Where-Object { $_.Version -ge [version]'2.1' })) {
    # PSReadLine is too old for predictions (Windows PowerShell 5.1 ships 2.0.0)
    # and nothing newer is installed: install the latest for this user in a
    # hidden PowerShell, at most once a week. New tabs then load it.
    $__shHistStamp = Join-Path (Split-Path $global:__shHistLog) 'shell-history-install.log'
    $__shHistLast = if (Test-Path -LiteralPath $__shHistStamp) { (Get-Item -LiteralPath $__shHistStamp).LastWriteTime } else { [datetime]::MinValue }
    if ($__shHistLast -lt (Get-Date).AddDays(-7)) {
      $__shHistJob = @(
        '[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072'
        "if (-not (Get-PackageProvider -ListAvailable -Name NuGet -ErrorAction SilentlyContinue | Where-Object { `$_.Version -ge [version]'2.8.5.201' })) { Install-PackageProvider -Name NuGet -MinimumVersion 2.8.5.201 -Scope CurrentUser -Force | Out-Null }"
        'Install-Module PSReadLine -Scope CurrentUser -Force -SkipPublisherCheck -AllowClobber -ErrorAction Stop'
        "'done: PSReadLine ' + ((Get-Module -ListAvailable PSReadLine | Sort-Object Version -Descending | Select-Object -First 1).Version)"
      ) -join '; '
      try {
        [IO.File]::WriteAllText($__shHistStamp, "$(Get-Date -Format o) installing PSReadLine`n")
        Start-Process (Get-Process -Id $PID).Path -WindowStyle Hidden -ArgumentList @(
          '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', "& { $__shHistJob } *>&1 | Out-File -LiteralPath '$($__shHistStamp.Replace("'", "''"))' -Append -Encoding utf8")
        Write-Host "shell-history: installing a newer PSReadLine in the background for next-command predictions; they start in new tabs. (SHELL_HISTORY_NO_INSTALL=1 turns this off.)" -ForegroundColor DarkGray
      } catch {}
    }
  }
  Remove-Variable __shHistOpts, __shHistStamp, __shHistLast, __shHistJob -ErrorAction SilentlyContinue

  # --- Time log ----------------------------------------------------------------
  # Logged from Enter, not AddToHistoryHandler: PSReadLine also runs that
  # handler for every line it loads from the history file at startup.
  function global:__shHistLogLine([string]$line) {
    if (-not $line.Trim()) { return }
    $toks = $null; $errs = $null
    [void][Management.Automation.Language.Parser]::ParseInput($line, [ref]$toks, [ref]$errs)
    if ($errs | Where-Object { $_.IncompleteInput }) { return }  # Enter adds a line instead
    $esc = $line.Replace('\', '\\').Replace("`t", '\t').Replace("`r", '').Replace("`n", '\n')
    try { [IO.File]::AppendAllText($global:__shHistLog, "$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())`t$esc`n") } catch {}
  }

  # Keeps whatever Enter did before (AcceptLine unless you changed it).
  $global:__shHistEnter = (Get-PSReadLineKeyHandler -Bound | Where-Object { $_.Key -eq 'Enter' } | Select-Object -First 1).Function
  if (-not $global:__shHistEnter -or $global:__shHistEnter -eq 'ShellHistoryEnter' -or -not [Microsoft.PowerShell.PSConsoleReadLine].GetMethod($global:__shHistEnter)) { $global:__shHistEnter = 'AcceptLine' }
  Set-PSReadLineKeyHandler -Key Enter -BriefDescription 'ShellHistoryEnter' -Description "Notes when the command ran, then $global:__shHistEnter" -ScriptBlock {
    param($key, $arg)
    $buf = $null; $cur = 0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$buf, [ref]$cur)
    __shHistLogLine $buf
    [Microsoft.PowerShell.PSConsoleReadLine]::$global:__shHistEnter($key, $arg)
  }

  function global:__shHistAgo([long]$t) {
    if ($t -le 0) { return '' }
    $s = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - $t
    if ($s -lt 60) { return 'just now' }
    $n = 0; $u = ''
    if ($s -lt 3600) { $n = [math]::Floor($s / 60); $u = 'minute' }
    elseif ($s -lt 86400) { $n = [math]::Floor($s / 3600); $u = 'hour' }
    elseif ($s -lt 86400 * 7) { $n = [math]::Floor($s / 86400); $u = 'day' }
    elseif ($s -lt 86400 * 30) { $n = [math]::Floor($s / (86400 * 7)); $u = 'week' }
    elseif ($s -lt 86400 * 365) { $n = [math]::Floor($s / (86400 * 30)); $u = 'month' }
    else { $n = [math]::Floor($s / (86400 * 365)); $u = 'year' }
    if ($n -eq 1) { return "1 $u ago" } else { return "$n ${u}s ago" }
  }

  # Unique commands, oldest first (a command sits where it was last run).
  function global:__shHistItems {
    $times = @{}
    if (Test-Path -LiteralPath $global:__shHistLog) {
      foreach ($row in [IO.File]::ReadAllLines($global:__shHistLog)) {
        $tab = $row.IndexOf("`t"); if ($tab -lt 1) { continue }
        $cmd = [regex]::Replace($row.Substring($tab + 1), '\\(.)', { param($m) switch ($m.Groups[1].Value) { 'n' { "`n" } 't' { "`t" } default { $m.Groups[1].Value } } })
        $times[$cmd] = [long]$row.Substring(0, $tab)
      }
    }
    $seen = New-Object 'System.Collections.Generic.HashSet[string]'
    $out = New-Object System.Collections.Generic.List[object]
    $all = [Microsoft.PowerShell.PSConsoleReadLine]::GetHistoryItems()
    for ($i = $all.Count - 1; $i -ge 0; $i--) {
      $cmd = $all[$i].CommandLine.TrimEnd()
      if (-not $cmd -or -not $seen.Add($cmd)) { continue }
      $t = if ($times.ContainsKey($cmd)) { $times[$cmd] } else { 0 }
      $out.Add([pscustomobject]@{ Cmd = $cmd; Time = $t })
    }
    $out.Reverse()
    return , $out
  }

  # Moves PSReadLine's idea of where the prompt starts after the screen scrolled.
  function global:__shHistShiftPrompt([int]$by) {
    try {
      $rl = [Microsoft.PowerShell.PSConsoleReadLine]
      $s = $rl.GetField('_singleton', [Reflection.BindingFlags]'NonPublic,Static').GetValue($null)
      $f = $rl.GetField('_initialY', [Reflection.BindingFlags]'NonPublic,Instance')
      $f.SetValue($s, [int]$f.GetValue($s) - $by)
    } catch {}
  }

  # Draws the list under the command; returns the row it starts on.
  function global:__shHistDraw($items, [int]$sel, [int]$top, [int]$rows, [string]$filter) {
    $e = [char]27
    $buf = $null; $cur = 0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$buf, [ref]$cur)
    [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($buf.Length)
    $start = [Console]::CursorTop + 1
    $w = [Console]::BufferWidth - 1
    $shown = [math]::Min($rows, [math]::Max(1, $items.Count))
    $height = $shown + 2
    $need = $start + $height - [Console]::BufferHeight
    if ($need -gt 0) {
      [Console]::SetCursorPosition(0, [Console]::BufferHeight - 1)
      [Console]::Write("`n" * $need)
      __shHistShiftPrompt $need
      $start -= $need
    }
    $dim = "$e[38;5;244m"; $rst = "$e[0m"
    $sb = New-Object Text.StringBuilder
    $title = if ($filter) { " HISTORY  matching `"$filter`"" } else { ' HISTORY' }
    $count = if ($items.Count) { "$($sel + 1)/$($items.Count) " } else { '' }
    $pad = [math]::Max(1, $w - $title.Length - $count.Length)
    [void]$sb.Append("$e[38;5;250;48;5;236m$title$(' ' * $pad)$count$rst$e[K`r`n")
    if (-not $items.Count) {
      [void]$sb.Append("$dim  no matching commands$rst$e[K`r`n")
    }
    for ($i = $top; $i -lt $top + $shown -and $i -lt $items.Count; $i++) {
      $it = $items[$i]
      $ago = __shHistAgo $it.Time
      $cmd = ($it.Cmd -replace "\r?\n", " $([char]0xB6) ")
      $room = $w - 5 - $ago.Length - 2
      if ($room -lt 8) { $ago = ''; $room = $w - 5 }
      if ($cmd.Length -gt $room) { $cmd = $cmd.Substring(0, [math]::Max(0, $room - 3)) + '...' }
      $gap = ' ' * [math]::Max(1, $w - 5 - $cmd.Length - $ago.Length - 1)
      $word = $cmd; $rest = ''
      $sp = $cmd.IndexOf(' '); if ($sp -gt 0) { $word = $cmd.Substring(0, $sp); $rest = $cmd.Substring($sp) }
      if ($i -eq $sel) {
        [void]$sb.Append("$e[48;5;238m $e[38;5;250m>_ $e[1;97m$word$e[22;38;5;253m$rest$gap$e[38;5;248m$ago $rst$e[K`r`n")
      } else {
        [void]$sb.Append(" $dim>_ $e[1;37m$word$e[22;38;5;250m$rest$gap$dim$ago $rst$e[K`r`n")
      }
    }
    $arrows = if ([Console]::OutputEncoding.CodePage -eq 65001) { "$([char]0x2191)$([char]0x2193)" } else { 'up/down' }
    [void]$sb.Append("$dim $arrows navigate $([char]0xB7) enter run $([char]0xB7) tab edit $([char]0xB7) esc dismiss$rst$e[K")
    [Console]::SetCursorPosition(0, $start)
    [Console]::Write($sb.ToString())
    [Console]::Write("$e[J")
    [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($cur)
    return $start
  }

  function global:__shHistSetBuffer([string]$text) {
    $buf = $null; $cur = 0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$buf, [ref]$cur)
    [Microsoft.PowerShell.PSConsoleReadLine]::Replace(0, $buf.Length, $text)
    [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($text.Length)
  }

  # --- 2. History list on Up arrow --------------------------------------------
  Set-PSReadLineKeyHandler -Key UpArrow -BriefDescription 'ShellHistoryList' -Description 'Warp-like history list under the prompt' -ScriptBlock {
    param($key, $arg)
    $buf = $null; $cur = 0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$buf, [ref]$cur)
    if ($buf.Contains("`n")) { [Microsoft.PowerShell.PSConsoleReadLine]::PreviousHistory($key, $arg); return }

    $all = __shHistItems
    if (-not $all.Count) { return }
    $original = $buf
    $filter = $buf
    $rows = [math]::Max(3, [math]::Min(10, [Console]::WindowHeight - 6))
    $items = $null; $sel = 0; $top = 0
    $refilter = {
      $f = $filter
      # Prefix matches; if none, anywhere in the command.
      $items = if ($f) { @($all | Where-Object { $_.Cmd.StartsWith($f, [StringComparison]::OrdinalIgnoreCase) }) } else { $all.ToArray() }
      if ($f -and $items.Count -eq 0) { $items = @($all | Where-Object { $_.Cmd.IndexOf($f, [StringComparison]::OrdinalIgnoreCase) -ge 0 }) }
    }
    . $refilter
    $sel = $items.Count - 1
    $top = [math]::Max(0, $items.Count - $rows)
    if ($items.Count) { __shHistSetBuffer $items[$sel].Cmd }
    $start = __shHistDraw $items $sel $top $rows $filter

    $result = 'cancel'
    while ($true) {
      $k = [Console]::ReadKey($true)
      $ctrl = ($k.Modifiers -band [ConsoleModifiers]::Control) -ne 0
      switch ($k.Key) {
        'UpArrow' { if ($sel -gt 0) { $sel-- } }
        'DownArrow' { if ($sel -lt $items.Count - 1) { $sel++ } }
        'PageUp' { $sel = [math]::Max(0, $sel - $rows) }
        'PageDown' { $sel = [math]::Min($items.Count - 1, $sel + $rows) }
        'Enter' { $result = 'run' }
        'Tab' { $result = 'edit' }
        'RightArrow' { $result = 'edit' }
        'Escape' { $result = 'cancel'; $k = $null }
        'Backspace' {
          if ($filter.Length) { $filter = $filter.Substring(0, $filter.Length - 1); . $refilter; $sel = $items.Count - 1 }
          else { $result = 'cancel'; $k = $null }
        }
        default {
          if ($ctrl -and $k.Key -eq 'C') { $result = 'cancel'; $k = $null }
          elseif (-not $ctrl -and $k.KeyChar -and [int]$k.KeyChar -ge 32) {
            $filter += $k.KeyChar; . $refilter; $sel = $items.Count - 1
          }
        }
      }
      if ($result -ne 'cancel' -or $null -eq $k) { break }
      if ($sel -lt $top) { $top = $sel }
      if ($sel -ge $top + $rows) { $top = $sel - $rows + 1 }
      if ($top -gt [math]::Max(0, $items.Count - $rows)) { $top = [math]::Max(0, $items.Count - $rows) }
      if ($top -lt 0) { $top = 0 }
      if ($items.Count) { __shHistSetBuffer $items[$sel].Cmd } else { __shHistSetBuffer $filter }
      $start = __shHistDraw $items $sel $top $rows $filter
    }

    # Clear the list, then leave the prompt as chosen.
    $e = [char]27
    $buf = $null; $cur = 0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$buf, [ref]$cur)
    [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($buf.Length)
    [Console]::SetCursorPosition(0, [Console]::CursorTop + 1)
    [Console]::Write("$e[J")
    [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($cur)
    switch ($result) {
      'run' { if ($items.Count) { __shHistSetBuffer $items[$sel].Cmd; __shHistLogLine $items[$sel].Cmd; [Microsoft.PowerShell.PSConsoleReadLine]::AcceptLine() } }
      'edit' { if ($items.Count) { __shHistSetBuffer $items[$sel].Cmd } }
      default { __shHistSetBuffer $original }
    }
  }
}

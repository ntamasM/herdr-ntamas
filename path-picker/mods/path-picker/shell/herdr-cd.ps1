# path-picker shell hook for PowerShell (Windows PowerShell 5.1 and PowerShell 7).
#
# Lets the path-picker mod change this terminal's folder without typing a
# command: the mod writes the folder to a small file and presses a key chord,
# and this key handler runs Set-Location and redraws the prompt in place,
# keeping whatever you had typed. Nothing is echoed and nothing is added to
# history: the prompt just changes, like Warp.
#
# Load it from your profile ($PROFILE):
#   $hp = Join-Path $HOME '.config\herdr-app\mods\path-picker\shell\herdr-cd.ps1'
#   if (Test-Path $hp) { . $hp }
# It does nothing outside Herdr (no HC_TERMINAL_ID) or without PSReadLine.

if ($env:HC_TERMINAL_ID -and (Get-Module PSReadLine)) {
  $global:__pathPickerHome = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $HOME '.config\herdr-app' }

  Set-PSReadLineKeyHandler -Chord 'Ctrl+Alt+Shift+F12' -BriefDescription 'HerdrPathPicker' -Description 'Change folder to the one path-picker chose' -ScriptBlock {
    $file = Join-Path $global:__pathPickerHome ".path-picker-cd-$env:HC_TERMINAL_ID"
    if (-not (Test-Path -LiteralPath $file)) { return }
    $path = ([IO.File]::ReadAllText($file)).Trim()
    if (-not $path) { return }
    [IO.File]::WriteAllText($file, '')
    if (Test-Path -LiteralPath $path -PathType Container) {
      Set-Location -LiteralPath $path
      [Microsoft.PowerShell.PSConsoleReadLine]::InvokePrompt()
    }
  }

  # Tells the mod this terminal has the hook (terminal ids are per herdr-core session).
  try { [IO.File]::WriteAllText((Join-Path $global:__pathPickerHome ".path-picker-shell-$env:HC_TERMINAL_ID"), "$PID") } catch {}
}

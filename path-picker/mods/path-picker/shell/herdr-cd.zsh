# path-picker shell hook for zsh (the macOS default shell).
#
# Lets the path-picker mod change this terminal's folder without typing a
# command: the mod writes the folder to a small file and presses a key chord
# (Ctrl+Alt+Shift+F12, sent as ESC[24;8~), and this ZLE widget runs cd and
# redraws the prompt in place, keeping whatever you had typed. Nothing is
# echoed and nothing is added to history: the prompt just changes, like Warp.
#
# Load it from ~/.zshrc (after your prompt theme):
#   hp=~/.config/herdr-app/mods/path-picker/shell/herdr-cd.zsh
#   [[ -r $hp ]] && source $hp; unset hp
# It does nothing outside Herdr (no HC_TERMINAL_ID) or in a non-interactive shell.

if [[ -n $HC_TERMINAL_ID && -o interactive ]]; then
  typeset -g __path_picker_home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}

  __path_picker_cd() {
    local file=$__path_picker_home/.path-picker-cd-$HC_TERMINAL_ID
    [[ -r $file ]] || return 0
    local dir=${"$(<$file)"//$'\n'/}
    [[ -n $dir ]] || return 0
    : >| $file
    [[ -d $dir ]] || return 0
    builtin cd -- $dir 2>/dev/null || return 0
    # Let prompt themes refresh (git branch, vcs_info, ...) as after a command.
    local fn
    for fn in precmd $precmd_functions; do
      (( $+functions[$fn] )) && $fn
    done
    zle .reset-prompt
  }
  zle -N __path_picker_cd

  local km
  for km in emacs viins vicmd; do
    bindkey -M $km '^[[24;8~' __path_picker_cd
  done
  unset km

  # Tells the mod this terminal has the hook (terminal ids are per herdr-core session).
  print -rn -- $$ >| $__path_picker_home/.path-picker-shell-$HC_TERMINAL_ID 2>/dev/null
fi

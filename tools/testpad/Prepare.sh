#!/bin/sh
# Run after extracting the helper archive. Only the verified TestPad ZIP is unpacked.
set -eu
umask 077
cd -P "$(dirname "$0")"
case "$(uname -s)" in
  Darwin) hash=$(shasum -a 256 TestPad.zip) ;;
  Linux) hash=$(sha256sum TestPad.zip) ;;
  *) exit 1 ;;
esac
if [ "${hash%% *}" != '@SHA256@' ]; then
  echo 'Не удалось проверить TestPad.zip.' >&2
  exit 1
fi
case "$HOME" in /*) ;; *) exit 1 ;; esac
folder=$(mktemp -d "$HOME/TestPad Pocket-XXXXXXXXXXXX")
unzip -nq TestPad.zip -d "$folder"
test -f "$folder/manifest.json"
printf 'Папка готова. Не удаляйте её после установки.\n%s\n' "$folder"
if [ "$(uname -s)" = Darwin ]; then
  exec open -R "$folder"
fi
# Use the desktop's file manager, including KDE and GNOME. Encode the full URI
# before passing it as a D-Bus string (home directories may contain commas).
if command -v dbus-send >/dev/null && command -v python3 >/dev/null; then
  uri=$(python3 -c 'from pathlib import Path; import sys; print(Path(sys.argv[1]).as_uri())' "$folder") &&
  dbus-send --session --print-reply --reply-timeout=4000 --dest=org.freedesktop.FileManager1 \
    /org/freedesktop/FileManager1 org.freedesktop.FileManager1.ShowItems \
    "array:string:$uri" string: >/dev/null 2>&1 && exit 0
fi
if command -v dolphin >/dev/null; then dolphin --select "$folder" && exit 0; fi
if command -v nautilus >/dev/null; then nautilus --select "$folder" && exit 0; fi
exec xdg-open "$HOME"

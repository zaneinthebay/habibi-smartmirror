#!/bin/bash
# Installs MagicMirror² plus this repo's modules and autostart on Raspberry Pi OS (Bookworm/Trixie, labwc).
# Safe to re-run: it never overwrites config.js, calendars.js, spotify.json, a kanshi config or autostart lines.
# Run as the desktop user (not root) from the repo folder:  ./install.sh
set -euo pipefail

REPO="$(cd "$(dirname "$0")" && pwd)"
MM_DIR="${MM_DIR:-$HOME/MagicMirror}"
MM_TAG="${MM_TAG:-v2.38.0}"

say() { printf '\n==> %s\n' "$*"; }

[ "$(id -u)" -ne 0 ] || { echo "Run as the desktop user, not root."; exit 1; }

say "Checking Node.js"
if ! command -v node >/dev/null; then
	echo "Node.js is missing. Install Node 24 first (see README, 'Software setup')."; exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 24 ]; then
	echo "Node $(node -v) is too old for MagicMirror $MM_TAG. Install Node 24 (see README)."; exit 1
fi
echo "node $(node -v), npm $(npm -v)"

say "MagicMirror in $MM_DIR"
if [ ! -d "$MM_DIR/.git" ]; then
	git clone --depth 1 --branch "$MM_TAG" https://github.com/MagicMirrorOrg/MagicMirror "$MM_DIR"
else
	echo "already cloned, leaving it as is"
fi
(cd "$MM_DIR" && npm run install-mm)

say "Copying modules"
for m in MMM-InkDay MMM-QuoteOfTheDay; do
	mkdir -p "$MM_DIR/modules/$m"
	cp -R "$REPO/modules/$m/." "$MM_DIR/modules/$m/"
	echo "  $m"
done

say "Config files (existing ones are kept)"
copy_if_missing() { if [ -e "$2" ]; then echo "  keep $2"; else cp "$1" "$2"; echo "  new  $2"; fi; }
copy_if_missing "$REPO/config/config.example.js" "$MM_DIR/config/config.js"
copy_if_missing "$REPO/config/calendars.example.js" "$MM_DIR/config/calendars.js"
chmod 600 "$MM_DIR/config/calendars.js"
if [ -e "$MM_DIR/config/spotify.json" ]; then chmod 600 "$MM_DIR/config/spotify.json"; fi

say "Start script"
install -m 755 "$REPO/system/start-mirror.sh" "$MM_DIR/start-mirror.sh"

say "Portrait rotation (kanshi)"
mkdir -p "$HOME/.config/kanshi"
copy_if_missing "$REPO/system/kanshi-config" "$HOME/.config/kanshi/config"

say "Autostart (labwc)"
AUTOSTART="$HOME/.config/labwc/autostart"
mkdir -p "$(dirname "$AUTOSTART")"
if [ ! -e "$AUTOSTART" ]; then
	# a user autostart replaces the system one, so start from the system copy
	if [ -e /etc/xdg/labwc/autostart ]; then cp /etc/xdg/labwc/autostart "$AUTOSTART"; else : > "$AUTOSTART"; fi
fi
add_line() { grep -qxF "$1" "$AUTOSTART" || { echo "$1" >> "$AUTOSTART"; echo "  added: $1"; }; }
grep -q 'kanshi' "$AUTOSTART" || add_line "/usr/bin/kanshi &"
add_line "/usr/bin/lwrespawn $MM_DIR/start-mirror.sh &"

say "Screen blanking off"
if command -v raspi-config >/dev/null; then
	sudo raspi-config nonint do_blanking 1 && echo "  disabled"
else
	echo "  raspi-config not found; turn off Screen Blanking in Raspberry Pi Configuration > Display"
fi

say "Done"
cat <<MSG
Next:
  1. Edit $MM_DIR/config/calendars.js (ICS URLs) and $MM_DIR/config/config.js (labels, cities, time zone).
  2. Check the config:  cd $MM_DIR && npm run config:check
  3. Optional Spotify band: see README, 'Spotify now playing'.
  4. Reboot. The mirror starts at login and restarts itself if it crashes.
MSG

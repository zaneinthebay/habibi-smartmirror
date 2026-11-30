#!/bin/bash
# Started at login by labwc (see system/labwc-autostart). lwrespawn restarts it if it exits.
# The short sleep gives the compositor and kanshi time to set the portrait output first.
MM_DIR="${MM_DIR:-$HOME/MagicMirror}"
cd "$MM_DIR" || exit 1
sleep 5
exec npm run start:wayland >> "$MM_DIR/mirror.log" 2>&1

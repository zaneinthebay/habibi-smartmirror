# AGENTS.md

Instructions for coding agents setting up or changing this mirror. The README has the full detail; this is the short path.

## Target

Raspberry Pi 4, Raspberry Pi OS 64-bit desktop (Debian 13 trixie, labwc Wayland, kanshi), Node 24 (NodeSource), MagicMirror² v2.38.0 in `~/MagicMirror`. Work over SSH as the desktop user, never as root.

## Setup

1. Ask the user for: SSH host and user, time zone, the two lane labels, forecast cities, and calendar ICS URLs. Never print, log or commit ICS URLs or Spotify tokens.
2. Install Node 24 if `node -v` is missing or below 24: `curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt install -y nodejs git`
3. Clone this repo to the Pi and run `./install.sh` (idempotent; never overwrites config).
4. Fill `~/MagicMirror/config/calendars.js` and edit `~/MagicMirror/config/config.js`. Nested module options (`lanes`, `places`, `zones`, `windDown`, `nightShift`) replace defaults as a whole.
5. Validate: `cd ~/MagicMirror && npm run config:check`
6. Restart: `pkill -f "[d]ist/electron --ozone"`. `lwrespawn` relaunches it within about 5 s. Logs: `tail -f ~/MagicMirror/mirror.log`.
7. Verify with a screenshot: `XDG_RUNTIME_DIR=/run/user/$(id -u) WAYLAND_DISPLAY=wayland-0 grim /tmp/out.png`, then copy it back and look at it.

Spotify is optional. Only set it up if asked: README, "Spotify now playing".

## Rules

- Install model is copy, not symlink: edit files in this repo, re-run `./install.sh` (or `cp -R modules/MMM-InkDay ~/MagicMirror/modules/`), restart.
- `config.js` is evaluated from a string by MagicMirror: use absolute requires via `global.root_path`, not relative paths.
- Don't install `wlsunset` or other gamma tools; gamma control fails on this setup. Night shift is CSS (`nightShift` option).
- Preview the evening screen with `debugTime: "21:30"`, and remove it afterwards.
- Keep the turntable static (pre-rendered PNGs); live 3D rendering costs the Pi a full CPU core.
- Ask before rebooting, editing `/boot/firmware/*`, or changing network settings; a mistake can lock you out of a closed mirror.
- Never touch hardware instructions involving the mains side of the power supply; that is the user's job, with a meter.

## Checks before committing changes

- `node --check` on every changed `.js` file, `bash -n` on shell scripts.
- `config/config.js`, `config/calendars.js`, `config/spotify.json` stay untracked.

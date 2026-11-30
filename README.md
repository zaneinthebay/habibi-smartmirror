# InkDay Mirror

Built on the shoulders of [zarif98/lululemon-mirror-project](https://github.com/zarif98/lululemon-mirror-project) and [olm3ca/mirror](https://github.com/olm3ca/mirror). Thank you to their authors (see [Credits](#credits-and-licenses)).

A discontinued Lululemon Studio Mirror (Mirror "Model One") turned into a portrait smart display. The original computer comes out, a universal LCD controller board drives the 40" panel over HDMI, and a Raspberry Pi 4 runs [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) with a custom full-screen module, **MMM-InkDay**.

What the screen shows, top to bottom (1080x1920, white ink on black):

- A row of values with one highlighted each day (optional)
- Today's date and two world clocks
- A 7-day high/low forecast for up to three cities, drawn as a small line chart with a row of numbers per city
- The rest of today as a two-lane timeline (for example one lane per person), from "now" down, with empty stretches folded into axis breaks
- Spotify "now playing" as a still life of a turntable with the album art spinning as the record label (optional)
- Quote of the day

In the evening it switches to a warm, dim wind-down screen: a short timeline of your evening routine, then "sleep", then the first thing on each calendar tomorrow and tomorrow's forecast. From 19:00 to 06:00 a CSS night-shift overlay warms the whole screen.

This README is written so a person, or a coding agent such as Codex or Claude Code, can follow it top to bottom. Agents: also read [AGENTS.md](AGENTS.md).

## Screenshots

| Day | Evening |
|---|---|
| ![Day screen](docs/screenshot-day.png) | ![Evening screen](docs/screenshot-night.png) |

Screenshots rendered from the example config. To take your own on the Pi (labwc/Wayland):

```bash
sudo apt install -y grim
XDG_RUNTIME_DIR=/run/user/1000 WAYLAND_DISPLAY=wayland-0 grim out.png
```

`1000` is the UID of the first user; check yours with `id -u`. The evening screen can be previewed at any time with the `debugTime` option.

## Contents

- [Parts](#parts)
- [Assembly](#assembly)
- [Software setup](#software-setup)
- [Configuration reference](#configuration-reference)
- [Spotify now playing (optional)](#spotify-now-playing-optional)
- [Troubleshooting](#troubleshooting)
- [Repository layout](#repository-layout)
- [Credits and licenses](#credits-and-licenses)

## Parts

| Part | Notes |
|---|---|
| Lululemon Studio Mirror (Mirror Model One) | The donor. Keep the glass, frame, panel, backlight, power supply and AC inlet tray. |
| LCD panel **LM40SAMFHD700AG25WV** (already inside) | 40", 1920x1080, LVDS. One of the two panels found in these units. Check the label on yours: the other common panel (Samsung LTI400HN01) needs a different controller. |
| Power supply **Megmeet MP118TX** (already inside) | Rails per public teardowns: 24 V, 12 V, 5 V and 5 V standby. Verify with a meter before using any of them. |
| Universal LCD controller board for that panel | An HDMI-input "LVDS controller board" kit sold for the LM40SAMFHD700AG25WV, with the matching LVDS cable. The reference builds below list boards known to work. Match the panel-voltage jumper to the panel. |
| **Raspberry Pi 4 Model B** | 2 GB is enough. Use a heatsink or small fan case; it lives in a closed box. |
| microSD card, name-brand, 32 GB or more | Boot from this. See [fake-capacity storage](#fake-capacity-usb-sticks-and-cards). |
| Micro-HDMI to HDMI cable | Pi HDMI0 (the port next to USB-C power) to the controller board. |
| 12 V to 5 V USB-C buck converter, 8 to 32 V in, 5 V 5 A out | Powers the Pi from the mirror's 12 V rail so the finished mirror has one power cord. Example: Amazon ASIN B0CRVW7N2J. A USB-C wall charger works while you build. |
| Multimeter | Not optional. Measure every voltage and polarity before connecting anything. |
| Lever wire connectors (Wago 221 or similar), zip ties, Kapton or electrical tape | For tapping the 12 V rail and tidying cables. |
| Short Ethernet patch cable (optional) | The inlet tray has an Ethernet pass-through jack. Useful because Wi-Fi is weak inside the closed metal case. |

## Assembly

> **Mains safety.** The power supply runs from 120/230 V AC. Unplug the mirror and wait several minutes before opening it; the supply's bulk capacitors can hold a dangerous charge after unplugging. Never touch or probe the AC (primary) side of the supply, the inlet wiring or the spade terminals. Work only on the low-voltage DC outputs, and only with the mirror unplugged while you connect things. If you are not comfortable around mains equipment, get help from someone who is.

General rules for this build:

- Wire colors inside these units do not follow conventions. Never trust a color or a silkscreened pin number on its own; measure.
- Before connecting any power wire, measure its voltage and polarity with the meter, then unplug, then connect.
- Test with the case open before you close it.

### 1. Teardown

1. Lay the mirror face down on a soft, clean surface (the glass is the front).
2. Remove the back cover screws and lift the cover off. Note where the AC inlet tray, power supply, amplifier and the original main board sit.
3. Photograph every connector before you unplug anything.
4. Disconnect and remove the original main computer board, its camera board and the microphone board. Leave the panel, its T-con board, the backlight driver and the power supply in place.

A public video walkthrough of this conversion ("jailbreaking the lululemon mirror", https://www.youtube.com/watch?v=_0gtiMi5AzI) and the reference builds listed below show the board layout in detail.

### 2. Controller board and wiring

1. Mount the controller board where the original main board was, on standoffs or insulating pads so nothing touches the metal back.
2. Connect the controller's LVDS cable to the panel's display input. The panel connector latches; squeeze the side latches to release or seat it.
3. Set the controller's panel-voltage jumper to match the panel (check the panel datasheet; for this panel it is commonly 12 V).
4. Power the controller board from the supply's 12 V rail as the controller's instructions describe, measuring first.
5. The supply only provides standby voltage until its power-on (PS-ON) line is pulled active. The original main board did this. Builders have handled it with a jumper or with the inlet tray's rocker switch. Identify the right pins by measurement, not by pin number, using the reference threads below.
6. Power up with nothing else connected. Many controllers show a test pattern (some label it "burn mode") with no HDMI signal. That means the panel, backlight and controller work. It should stop once the Pi sends a picture. If it does not, check the controller's input selection or its factory menu.

### 3. Power for the Pi

While building, power the Pi from a normal 5 V 3 A USB-C charger. For the finished single-cord build:

1. With the mirror unplugged, identify the supply's 12 V output and ground. Plug in, measure 12 V and confirm polarity, unplug again.
2. Tap the 12 V and ground wires with lever connectors and run them to the buck converter's input. Reversed input polarity can destroy these converters; check twice.
3. Plug the converter's USB-C output into the Pi. A Pi 4 needs no USB-PD negotiation, so a fixed 5 V supply is fine.
4. Power on and check for undervoltage: `vcgencmd get_throttled` should print `throttled=0x0`.

### 4. Mounting the Pi

1. Mount the Pi in a ventilated spot away from the power supply's heat, on standoffs or in a case fixed with double-sided foam tape or screws.
2. Connect micro-HDMI from the Pi's HDMI0 port to the controller board.
3. Keep the microSD card reachable, or plan to pull the Pi out to reflash.
4. If you can, connect Ethernet through the inlet tray's pass-through jack. See [Wi-Fi drops after closing the case](#wi-fi-drops-after-closing-the-case).
5. Secure loose cables with zip ties so nothing rests on the panel's boards. Close the case only after the software works.

### Audio (not covered)

The mirror's original amplifier and speakers can stay in place. Driving them from the Pi 4's 3.5 mm jack is possible but not part of this build; see the reference builds.

### Reference builds and threads

- olm3ca/mirror, the main community guide: https://github.com/olm3ca/mirror (panel notes, controller compatibility, and issue #24 on power supply pinouts and powering a Pi)
- zarif98/lululemon-mirror-project, same panel and supply with a Pi 5 and MagicMirror²: https://github.com/zarif98/lululemon-mirror-project

## Software setup

Tested with: Raspberry Pi 4 Model B, Raspberry Pi OS 64-bit with desktop (Debian 13 "trixie", labwc Wayland compositor, kanshi), Node.js 24 from NodeSource, MagicMirror² 2.38.0. Paths below assume the user `pi` (home `/home/pi`); substitute your own.

### 1. Flash the card

1. Install Raspberry Pi Imager: https://www.raspberrypi.com/software/
2. Device: Raspberry Pi 4. OS: Raspberry Pi OS (64-bit) with desktop. Storage: your name-brand microSD card.
3. In OS customisation set a hostname (for example `mirror`), a username and password, your Wi-Fi and country, your time zone, and enable SSH.
4. Write and verify, put the card in the Pi, power the mirror on.

The desktop will appear sideways until step 4.

### 2. Connect and update

```bash
ssh pi@mirror.local
sudo apt update && sudo apt full-upgrade -y
```

### 3. Install Node.js 24

MagicMirror 2.38.0 needs Node `>=22.22.2 <23 || >=24`. Debian's packaged Node may be older, so install from NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git
node -v   # v24.x
```

### 4. Run the installer

```bash
git clone https://github.com/zaneinthebay/habibi-smartmirror ~/habibi-smartmirror
cd ~/habibi-smartmirror
./install.sh
```

`install.sh` is idempotent and never overwrites your config. It:

1. Checks Node, then clones MagicMirror `v2.38.0` into `~/MagicMirror` (if not already there) and runs `npm run install-mm`.
2. Copies `modules/MMM-InkDay` and `modules/MMM-QuoteOfTheDay` into `~/MagicMirror/modules/` (copies, not symlinks; re-run after pulling changes).
3. Creates `~/MagicMirror/config/config.js` and `calendars.js` from the examples if they do not exist.
4. Installs `~/MagicMirror/start-mirror.sh`.
5. Creates `~/.config/kanshi/config` (portrait rotation) if missing.
6. Adds kanshi and `lwrespawn ~/MagicMirror/start-mirror.sh` to `~/.config/labwc/autostart`. If that file does not exist yet it is first copied from `/etc/xdg/labwc/autostart`, because a user autostart file replaces the system one.
7. Turns off screen blanking (`raspi-config nonint do_blanking 1`).

The same steps by hand:

```bash
cd ~ && git clone --depth 1 --branch v2.38.0 https://github.com/MagicMirrorOrg/MagicMirror
cd MagicMirror && npm run install-mm
cp -R ~/habibi-smartmirror/modules/MMM-InkDay ~/habibi-smartmirror/modules/MMM-QuoteOfTheDay modules/
cp ~/habibi-smartmirror/config/config.example.js config/config.js
cp ~/habibi-smartmirror/config/calendars.example.js config/calendars.js && chmod 600 config/calendars.js
install -m 755 ~/habibi-smartmirror/system/start-mirror.sh ~/MagicMirror/start-mirror.sh
mkdir -p ~/.config/kanshi && cp ~/habibi-smartmirror/system/kanshi-config ~/.config/kanshi/config
# then merge system/labwc-autostart into ~/.config/labwc/autostart
sudo raspi-config nonint do_blanking 1
```

### 5. Portrait rotation

`system/kanshi-config`:

```
profile mirror {
  output HDMI-A-1 mode 1920x1080@60 transform 90
}
```

If the picture is upside down, use `transform 270`. Confirm the output name with `wlr-randr`. kanshi is started from the labwc autostart.

### 6. Autostart

`system/labwc-autostart` shows the full file. The mirror line is:

```
/usr/bin/lwrespawn /home/pi/MagicMirror/start-mirror.sh &
```

Replace `/home/pi` with your own home folder if your user isn't `pi`.

`lwrespawn` restarts the script whenever it exits, so a crashed or killed MagicMirror comes back on its own. `start-mirror.sh` waits 5 seconds for the compositor, then runs `npm run start:wayland` and appends output to `~/MagicMirror/mirror.log`.

### 7. Configure

1. Put your calendars' secret ICS URLs in `~/MagicMirror/config/calendars.js` (see [Calendars](#calendars)).
2. Edit `~/MagicMirror/config/config.js`: lane labels, time zone, clocks, forecast cities (see the [reference](#configuration-reference)).
3. Check it: `cd ~/MagicMirror && npm run config:check`
4. Reboot, or restart MagicMirror (see [Restarting MagicMirror](#restarting-magicmirror)).

## Configuration reference

### Calendars

`config/calendars.js` (git-ignored) exports two lists, one per timeline lane:

```js
module.exports = {
	laneA: [{ name: "a-personal", url: "https://...ics" }],
	laneB: [{ name: "b-personal", url: "https://...ics" }]
};
```

| Key | Meaning |
|---|---|
| `name` | Unique calendar name. MMM-InkDay matches events to lanes by this name. |
| `url` | The calendar's secret iCal/ICS address. Entries with an empty `url` are skipped. Treat these URLs like passwords. |

`config.js` reads this file and feeds every calendar to MagicMirror's built-in `calendar` module, which has no position: it renders nothing and only broadcasts events. MagicMirror evaluates `config.js` from a string, so the file is required by absolute path through `global.root_path`; a relative `require("./calendars.js")` does not work.

Built-in `calendar` module settings used: `maximumEntries: 100`, `maximumNumberOfDays: 2` (today and tomorrow are all the module needs), `broadcastPastEvents: true` (so events already running still show), `fetchInterval: 5 * 60 * 1000`.

### MMM-InkDay options

Put these in the module's `config` block. Anything left out uses the default. MagicMirror merges module defaults one level deep, so a nested option (`lanes`, `zones`, `places`, `windDown`, `nightShift`, `demoTrack`) replaces the default as a whole: give all of its fields.

| Option | Default | Meaning |
|---|---|---|
| `lanes` | `[{ label: "Person A", calendars: [] }, { label: "Person B", calendars: [] }]` | The two timeline lanes, left then right. `label` is the heading; `calendars` lists calendar `name`s. A lane with no calendars shows "Calendar not linked". Only the first two lanes are drawn. |
| `localTz` | `"America/New_York"` | IANA time zone for the date, the timeline, the evening screen and the forecast's day boundaries. |
| `zones` | New York, London | The two clocks: `[{ name, tz }]`. |
| `places` | New York, London (example coordinates) | Forecast cities, in legend and row order: `{ name, abbr, lat, lon, mark, tz }`. `mark` is `"circle"`, `"square"` or `"triangle"`; give each city a different one. `abbr` labels the number rows (defaults to initials). `tz` is optional and defaults to `localTz`. One to three cities fit. Forecasts come from [Open-Meteo](https://open-meteo.com/) (free, no key). |
| `temperatureUnit` | `"fahrenheit"` | `"fahrenheit"` or `"celsius"`. |
| `breakHours` | `2` | Empty stretches this many hours or longer collapse into an axis break ("3 hours"). |
| `hourPx` | `96` | Height of one hour in the timeline. Shrinks (to a minimum of 36) only if the day would not fit. |
| `timelineHeight` | `680` | Maximum timeline height in px. |
| `playerHeight` | `366` | Height the timeline gives up while something is playing on Spotify. |
| `values` | `["Value one", "Value two", "Value three", "Value four"]` | Words shown in the top row. One is highlighted each day, advancing at local midnight. `[]` hides the row. |
| `windDown` | see below | The evening screen. `false` or `null` disables it. |
| `windDown.start`, `windDown.end` | `"21:00"`, `"05:00"` | From `start` until `end` (24 h, local) the evening screen replaces the day screen. |
| `windDown.steps` | Wind down 21:00, Read 21:30, Get ready for bed 21:45, Lights out 22:00 | Your routine: `[{ at: "HH:MM", title, note }]`. Each step runs until the next starts; the last lasts 15 minutes. `note` is optional and shows on taller blocks. An empty list turns the evening screen off. The heading reads "Time to wind down." until the last step, then "Good night." |
| `nightShift` | `{ start: "19:00", end: "06:00" }` | Between these times a warm multiply overlay covers the whole screen (fades over 2 minutes). `null` disables it. |
| `debugTime` | `""` | `"21:20"` pretends it is that local time, to preview the evening screen during the day. Leave empty in normal use. |
| `spinSeconds` | `9` | Seconds per turn of the album-art record label. |
| `demoTrack` | `null` | `{ title, artist, art }` (art is an image URL) to preview the now-playing band without Spotify. Overrides Spotify while set. |
| `weatherInterval` | `30 * 60 * 1000` | Forecast refresh, ms. |
| `quoteInterval` | `60 * 60 * 1000` | Quote refresh, ms. The quote is fetched from [ZenQuotes](https://zenquotes.io/) once per day and cached. |

Spotify credentials do not go in `config.js`. See the next section.

### MMM-QuoteOfTheDay (optional)

A small standalone quote module for people who use the stock MagicMirror layout instead of MMM-InkDay (which has its own quote line). Example:

```js
{ module: "MMM-QuoteOfTheDay", position: "upper_third", config: { updateInterval: 60 * 60 * 1000, retryInterval: 30 * 1000 } }
```

| Option | Default | Meaning |
|---|---|---|
| `updateInterval` | `3600000` | How often to ask for the quote once one has loaded, ms. |
| `retryInterval` | `30000` | Retry interval until the first quote loads, ms. |

`config/custom.example.css` has matching region styles for a 1080x1920 screen; copy it to `config/custom.css` only if you use stock modules.

### start-mirror.sh

| Variable | Default | Meaning |
|---|---|---|
| `MM_DIR` | `$HOME/MagicMirror` | MagicMirror folder. |

To debug the renderer with Chrome DevTools, append `-- --remote-debugging-port=9222` to the `npm run start:wayland` line. It binds to localhost only; reach it over `ssh -L 9222:localhost:9222`. Leave it off normally.

### install.sh

| Variable | Default | Meaning |
|---|---|---|
| `MM_DIR` | `$HOME/MagicMirror` | Where to clone MagicMirror. If you change it, also set `MM_DIR` for `start-mirror.sh`. |
| `MM_TAG` | `v2.38.0` | MagicMirror release to clone. |

## Spotify now playing (optional)

The band appears only while something is playing on your Spotify account. Without `config/spotify.json` the module never contacts Spotify and the band never shows. Every other feature works without it.

The module uses the PKCE flow, so there is no client secret on the Pi. It needs a file with your app's client ID and a refresh token:

```json
{ "client_id": "...", "refresh_token": "..." }
```

### Get one

1. Go to https://developer.spotify.com/dashboard and create an app. Any name. Redirect URI: `http://127.0.0.1:8888/callback` (Spotify rejects `localhost`; loopback IP literals may use plain HTTP). APIs used: Web API.
2. Copy the app's Client ID. Under User Management, add the Spotify account whose playback you want to show (apps in development mode only work for listed users).
3. On any computer with Node 18 or newer and a browser (the Pi's desktop works too):

   ```bash
   node tools/spotify-auth.js <client_id> spotify.json
   ```

   Open the printed URL, approve, and the script writes `spotify.json` (mode 600). It requests the scopes `user-read-currently-playing user-read-playback-state`.
4. Copy it to the mirror: `scp spotify.json pi@mirror.local:MagicMirror/config/spotify.json`, then `chmod 600 ~/MagicMirror/config/spotify.json` on the Pi.

No restart is needed; the module notices the file within a few seconds. Spotify rotates refresh tokens, and the module writes the new one back into the same file, so it must stay writable by the desktop user. If the token is revoked, the band disappears and the log shows `token refresh failed (invalid_grant)`; run the script again.

To do it by hand instead: generate a 43 to 128 character random `code_verifier`, send the user to `https://accounts.spotify.com/authorize` with `response_type=code`, your `client_id`, `redirect_uri`, `code_challenge_method=S256`, `code_challenge` (base64url SHA-256 of the verifier) and `scope`, then POST the returned `code` to `https://accounts.spotify.com/api/token` with `grant_type=authorization_code`, `code`, `redirect_uri`, `client_id` and `code_verifier`. Spotify's guide: https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow

Polling: every 5 seconds while playing, every 15 seconds when nothing plays, and it honors Spotify's `Retry-After` on rate limits.

## Troubleshooting

### Fake-capacity USB sticks and cards

Cheap no-name USB sticks are often fake: they report a large capacity but store only a fraction, and can write at a few KB/s. One such stick turned a Pi OS install into an hours-long failure. Boot from a name-brand microSD card bought from a reputable seller. To test a suspect drive, run `f3write`/`f3read` (Linux and macOS, package `f3`) or H2testw (Windows); they write and verify the full capacity.

### Wi-Fi drops after closing the case

The mirror's back is metal and blocks most of the Pi's Wi-Fi, especially 5 GHz. If SSH works with the case open but not closed:

- Use Ethernet through the inlet tray's pass-through jack (best).
- Or prefer a 2.4 GHz network, which carries through better.
- Or use a USB Wi-Fi adapter on a short extension so its antenna sits near a gap or plastic part.

Check with `iwconfig wlan0` (link quality) or `nmcli dev wifi` before closing the case.

### "gamma control of output failed" / night light does nothing

System-level color temperature tools such as `wlsunset` need the compositor's gamma-control protocol. On this Pi with labwc they fail with `gamma control of output failed`. That is why MMM-InkDay does night shift itself: a full-screen CSS layer with `mix-blend-mode: multiply` fades in between `nightShift.start` and `nightShift.end`. Don't install `wlsunset`; adjust or disable `nightShift` instead.

### Restarting MagicMirror

Because `lwrespawn` restarts `start-mirror.sh` whenever it exits, restarting is just killing it:

```bash
pkill -f "[d]ist/electron --ozone"     # MagicMirror's Electron process; lwrespawn brings it back in ~5 s
pgrep -af "[d]ist/electron --ozone"    # check it is running again
tail -f ~/MagicMirror/mirror.log
```

The brackets in `[d]ist` stop the pattern from matching the `pkill`/`pgrep` command itself. To stop it for good, remove or comment out the `lwrespawn ... start-mirror.sh` line in `~/.config/labwc/autostart`, log out and back in (or reboot), then kill the process. To run it in the foreground while developing, do that first, then `cd ~/MagicMirror && npm run start:wayland`.

After editing files under `modules/MMM-InkDay`, re-run `./install.sh` (or copy the module again) and restart.

### Other

| Symptom | Fix |
|---|---|
| Screen sideways or upside down | Check `~/.config/kanshi/config`; switch `transform 90` and `270`. Run `wlr-randr` to see the output name. |
| Screen goes black after 10 minutes | Screen blanking is still on: `sudo raspi-config nonint do_blanking 1`, reboot. |
| Controller shows a test pattern with the Pi connected | The Pi is not sending HDMI: use HDMI0, reseat the cable, confirm the Pi booted (green LED activity), check the controller's input setting. |
| Edges cropped by the frame | Add margins to the kernel command line in `/boot/firmware/cmdline.txt`, for example `video=HDMI-A-1:1920x1080@60,margin_left=96,margin_right=96,margin_top=54,margin_bottom=54`. |
| "Calendar not linked" | That lane's `calendars` list is empty, or the names don't match `calendars.js`. |
| No events but calendars are linked | Run `npm run config:check`; check `mirror.log` for calendar fetch errors (it can contain your private ICS URLs, so redact them before sharing a log); confirm the ICS URL opens in a browser. |
| "Forecast loading" never goes away | No internet, or a bad `lat`/`lon`. `mirror.log` shows `[MMM-InkDay] weather:` errors. |
| Undervoltage warnings | `vcgencmd get_throttled` not `0x0`: use a 5 V supply rated 3 A or more, short cable. |
| Pi sluggish, fan loud | The turntable is a static image on purpose; check `top` for other load. Keep `spinSeconds` slow. |

## Repository layout

```
modules/MMM-InkDay/          full-screen module: JS, node helper, CSS, fonts, turntable images
modules/MMM-QuoteOfTheDay/   optional standalone quote module
config/config.example.js     MagicMirror config (copy to config/config.js)
config/calendars.example.js  calendar URLs (copy to config/calendars.js)
config/spotify.example.json  shape of config/spotify.json
config/custom.example.css    optional styles for stock modules
system/start-mirror.sh       launcher run by lwrespawn
system/kanshi-config         portrait rotation
system/labwc-autostart       autostart example
tools/spotify-auth.js        one-time Spotify PKCE sign-in
install.sh                   installer
docs/                        screenshots
```

`config/config.js`, `config/calendars.js`, `config/spotify.json`, `*.bak*` and `mirror.log` are git-ignored. Never commit them.

## Credits and licenses

- Code: MIT, see [LICENSE](LICENSE).
- Fonts: Inter and Instrument Serif, SIL Open Font License 1.1, see [modules/MMM-InkDay/fonts/README.md](modules/MMM-InkDay/fonts/README.md).
- [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) (MIT), [Open-Meteo](https://open-meteo.com/) forecasts, [ZenQuotes](https://zenquotes.io/) quotes, the Spotify Web API.

### Thank you

This build stands on the work of people who figured out the Lululemon Mirror first and shared it openly:

- **[@zarif98](https://github.com/zarif98)** for [lululemon-mirror-project](https://github.com/zarif98/lululemon-mirror-project). It was the reference build for this project, and its documentation of the panel, power supply and MagicMirror² setup made this conversion possible.
- **[@olm3ca](https://github.com/olm3ca)** and everyone who contributed to [olm3ca/mirror](https://github.com/olm3ca/mirror), the community guide to the panel, controller boards and power supply pinouts.
- The creator of the "jailbreaking the lululemon mirror" [video walkthrough](https://www.youtube.com/watch?v=_0gtiMi5AzI).
- The [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) maintainers and contributors.

If this repo helps you, please star theirs too.

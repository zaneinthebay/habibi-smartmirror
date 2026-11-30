const NodeHelper = require("node_helper");
const fs = require("fs");
const path = require("path");

// Optional. { "client_id": "...", "refresh_token": "..." } from a Spotify app using PKCE (no client secret).
// The file must stay writable: Spotify rotates the refresh token and the new one is saved back here.
// Without the file the now-playing band simply never appears.
const MM_ROOT = global.root_path || path.resolve(__dirname, "..", "..");
const SPOTIFY_FILE = path.join(MM_ROOT, "config", "spotify.json");

module.exports = NodeHelper.create({
	quoteCache: { day: null, quote: null },
	sp: { cred: null, mtime: 0, access: null, exp: 0, dead: false, wait: 0, busy: false, last: undefined, track: null },

	start () { setInterval(() => this.spotify(), 5000); },
	weatherCache: null,

	async socketNotificationReceived (n, p) {
		if (n === "INKDAY_INIT") { this.loc = p; this.sendSocketNotification("INKDAY_SPOTIFY", this.sp.track); await this.weather(); await this.quote(); }
		if (n === "INKDAY_WEATHER") { this.loc = p; await this.weather(); }
		if (n === "INKDAY_QUOTE") await this.quote();
	},

	async weather () {
		const { tz, unit } = this.loc || {};
		const places = (this.loc && this.loc.places) || [];
		if (!places.length) return;
		const list = (k) => places.map((p) => p[k]).join(",");
		// one request for every city: Open-Meteo answers with one forecast per coordinate pair, in order
		const url = `https://api.open-meteo.com/v1/forecast?latitude=${list("lat")}&longitude=${list("lon")}&daily=temperature_2m_max,temperature_2m_min,weather_code&temperature_unit=${unit === "celsius" ? "celsius" : "fahrenheit"}&timezone=${places.map((p) => encodeURIComponent(p.tz || tz)).join(",")}&forecast_days=7`;
		try {
			const r = await fetch(url);
			const j = await r.json();
			const sets = Array.isArray(j) ? j : [j];
			if (sets.length !== places.length || !sets.every((x) => x && x.daily)) throw new Error(j.reason || "unexpected forecast reply");
			this.weatherCache = {
				places: sets.map((x, k) => ({
					name: places[k].name,
					abbr: places[k].abbr,
					mark: places[k].mark,
					days: x.daily.time.map((t, i) => ({
						dow: new Date(`${t}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" }),
						hi: Math.round(x.daily.temperature_2m_max[i]),
						lo: Math.round(x.daily.temperature_2m_min[i]),
						code: x.daily.weather_code[i]
					}))
				}))
			};
		} catch (e) { console.error("[MMM-InkDay] weather:", e.message); }
		if (this.weatherCache) this.sendSocketNotification("INKDAY_WEATHER_RESULT", this.weatherCache);
	},

	async quote () {
		const today = new Date().toDateString();
		if (this.quoteCache.day !== today || !this.quoteCache.quote) {
			try {
				const r = await fetch("https://zenquotes.io/api/today");
				const j = await r.json();
				if (j && j[0] && j[0].q) this.quoteCache = { day: today, quote: { q: j[0].q, a: j[0].a } };
			} catch (e) { console.error("[MMM-InkDay] quote:", e.message); }
		}
		if (this.quoteCache.quote) this.sendSocketNotification("INKDAY_QUOTE_RESULT", this.quoteCache.quote);
	},

	/* ---------- Spotify: what is playing right now ---------- */
	spotifyCred () {
		let st;
		try { st = fs.statSync(SPOTIFY_FILE); } catch (e) { this.sp.cred = null; this.sp.mtime = 0; return null; }
		if (st.mtimeMs !== this.sp.mtime) {
			this.sp.mtime = st.mtimeMs; this.sp.access = null; this.sp.dead = false;
			try { this.sp.cred = JSON.parse(fs.readFileSync(SPOTIFY_FILE, "utf8")); } catch (e) { this.sp.cred = null; }
		}
		const c = this.sp.cred;
		return c && c.client_id && c.refresh_token ? c : null;
	},

	async spotifyToken (cred) {
		if (this.sp.access && Date.now() < this.sp.exp - 60000) return this.sp.access;
		const r = await fetch("https://accounts.spotify.com/api/token", {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: cred.refresh_token, client_id: cred.client_id })
		});
		const j = await r.json().catch(() => ({}));
		if (!r.ok) {
			if (j.error === "invalid_grant" || j.error === "invalid_client") this.sp.dead = true;   // needs a new sign-in
			throw new Error(`token refresh failed (${j.error || r.status})`);
		}
		if (j.refresh_token && j.refresh_token !== cred.refresh_token) {   // PKCE rotates the refresh token: keep the new one
			cred.refresh_token = j.refresh_token;
			fs.writeFileSync(`${SPOTIFY_FILE}.tmp`, JSON.stringify(cred), { mode: 0o600 });
			fs.renameSync(`${SPOTIFY_FILE}.tmp`, SPOTIFY_FILE);
			this.sp.mtime = fs.statSync(SPOTIFY_FILE).mtimeMs;
		}
		this.sp.access = j.access_token;
		this.sp.exp = Date.now() + (j.expires_in || 3600) * 1000;
		return this.sp.access;
	},

	async spotify () {
		if (this.sp.busy) return;
		this.sp.busy = true;
		try {
			const cred = this.spotifyCred();
			if (!cred) return this.pushTrack(null);
			if (this.sp.dead || Date.now() < this.sp.wait) return;
			const token = await this.spotifyToken(cred);
			const r = await fetch("https://api.spotify.com/v1/me/player/currently-playing?additional_types=episode", { headers: { Authorization: `Bearer ${token}` } });
			if (r.status !== this.sp.status) { this.sp.status = r.status; console.log(`[MMM-InkDay] spotify: API answered ${r.status}${r.status === 200 ? " (something is playing)" : r.status === 204 ? " (connected, nothing playing)" : ""}`); }
			if (r.status === 401) { this.sp.access = null; return; }
			if (r.status === 429) { this.sp.wait = Date.now() + (+r.headers.get("retry-after") || 30) * 1000; return; }
			let t = null;
			if (r.status === 200) {
				const j = await r.json().catch(() => null), it = j && j.item;
				if (j && j.is_playing && it) {
					const imgs = (it.album && it.album.images) || it.images || [];
					t = {
						id: it.id,
						title: it.name,
						artist: (it.artists || []).map((a) => a.name).join(", ") || (it.show && it.show.name) || "",
						art: (imgs.find((i) => i.width && i.width <= 320) || imgs[0] || {}).url || ""
					};
				}
			}
			if (!t) this.sp.wait = Date.now() + 14000;   // nothing playing: check every 15s instead of every 5s
			this.pushTrack(t);
		} catch (e) {
			console.error("[MMM-InkDay] spotify:", e.message);
			if (this.sp.dead) this.pushTrack(null);
		} finally { this.sp.busy = false; }
	},

	pushTrack (t) {
		const key = JSON.stringify(t);
		if (key === this.sp.last) return;
		this.sp.last = key; this.sp.track = t;
		if (this.io) this.sendSocketNotification("INKDAY_SPOTIFY", t);
	}
});

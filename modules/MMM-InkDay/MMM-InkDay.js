/* MMM-InkDay: date, two clocks, the rest of today as a two-lane timeline (with axis breaks),
 * 7-day temperature curve, quote of the day, an optional Spotify now-playing band and an
 * evening wind-down screen. Calendar data comes from the default calendar module's
 * CALENDAR_EVENTS broadcast (that module needs no position). */
Module.register("MMM-InkDay", {
	defaults: {
		lanes: [                    // two timeline lanes, left then right; calendars are calendar names from the calendar module
			{ label: "Person A", calendars: [] },
			{ label: "Person B", calendars: [] }
		],
		localTz: "America/New_York",
		zones: [{ name: "New York", tz: "America/New_York" }, { name: "London", tz: "Europe/London" }],
		places: [                   // forecast lines, in legend and row order; mark is square, circle or triangle. Example coordinates.
			{ name: "New York", abbr: "NYC", lat: 40.7128, lon: -74.0060, mark: "circle" },
			{ name: "London", abbr: "LDN", lat: 51.5074, lon: -0.1278, tz: "Europe/London", mark: "square" }
		],
		temperatureUnit: "fahrenheit",   // or "celsius"
		breakHours: 2,              // empty stretches this long or longer become an axis break
		hourPx: 96,                 // height of one hour; shrinks only if the day would not fit
		values: ["Value one", "Value two", "Value three", "Value four"],   // one glows each day; [] hides the row
		windDown: {                 // from start until end the mirror shows the evening routine in place of the day
			start: "21:00", end: "05:00",
			steps: [                // each step runs until the next one starts; the last one lasts 15 minutes
				{ at: "21:00", title: "Wind down", note: "lights low, screens off" },
				{ at: "21:30", title: "Read", note: "a few pages" },
				{ at: "21:45", title: "Get ready for bed" },
				{ at: "22:00", title: "Lights out" }
			]
		},
		nightShift: { start: "19:00", end: "06:00" },   // warm, blue-light-filtered screen between these times
		debugTime: "",              // "21:20" pretends it is that local time, to check the evening screen during the day
		timelineHeight: 680,        // most height the timeline may take
		playerHeight: 366,          // height the timeline gives up while a song is playing
		spinSeconds: 9,             // one turn of the record; slow and smooth (an LP at 33 rpm is 1.8)
		demoTrack: null,            // { title, artist, art } to preview the now-playing band
		weatherInterval: 30 * 60 * 1000,
		quoteInterval: 60 * 60 * 1000
	},

	getStyles () { return ["fonts.css", "MMM-InkDay.css"]; },

	start () {
		this.events = [];
		this.weather = null;
		this.quote = null;
		this.track = this.config.demoTrack || null;
		const loc = { tz: this.config.localTz, places: this.config.places, unit: this.config.temperatureUnit };
		this.sendSocketNotification("INKDAY_INIT", loc);
		setInterval(() => this.sendSocketNotification("INKDAY_WEATHER", loc), this.config.weatherInterval);
		setInterval(() => this.sendSocketNotification("INKDAY_QUOTE"), this.config.quoteInterval);
		setInterval(() => this.updateDom(0), 30 * 1000);
	},

	notificationReceived (n, payload) {
		if (n === "CALENDAR_EVENTS" && Array.isArray(payload)) { this.events = payload; this.updateDom(0); }
	},

	socketNotificationReceived (n, p) {
		if (n === "INKDAY_WEATHER_RESULT") this.weather = p;
		if (n === "INKDAY_QUOTE_RESULT") this.quote = p;
		if (n === "INKDAY_SPOTIFY") this.track = this.config.demoTrack || p;
		this.updateDom(0);
	},

	/* ---------- helpers ---------- */
	esc (s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]); },
	tzParts (date, tz) {
		const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit", hourCycle: "h23" }).formatToParts(date).map((x) => [x.type, x.value]));
		return { ymd: `${p.year}-${p.month}-${p.day}`, h: +p.hour % 24, m: +p.minute };
	},
	hm12 (date, tz) { return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(date); },
	shortT (date, tz) { return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).format(date).replace(/\s?[AP]M$/, ""); },
	icon (code) {
		const S = "fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"";
		const sun = `<svg viewBox="0 0 48 48" ${S}><circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/></svg>`;
		const cloud = `<svg viewBox="0 0 48 48" ${S}><path d="M14 36h21a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 0 13z"/></svg>`;
		const partly = `<svg viewBox="0 0 48 48" ${S}><circle cx="18" cy="17" r="6"/><path d="M18 5v3M6 17h3M9.5 8.5l2 2M26.5 8.5l-2 2"/><path d="M17 39h18a7 7 0 0 0 0-14 9.5 9.5 0 0 0-18 2.5 5.8 5.8 0 0 0 0 11.5z"/></svg>`;
		const rain = `<svg viewBox="0 0 48 48" ${S}><path d="M14 30h21a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 0 13z"/><path d="M17 36l-2 5M25 36l-2 5M33 36l-2 5"/></svg>`;
		const snow = `<svg viewBox="0 0 48 48" ${S}><path d="M14 30h21a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 0 13z"/><path d="M17 38h.01M25 41h.01M33 38h.01"/></svg>`;
		if (code === 0) return sun;
		if (code <= 2) return partly;
		if (code <= 48) return cloud;
		if ((code >= 71 && code <= 77) || code === 85 || code === 86) return snow;
		return rain;
	},

	/* today's events for one lane, in fractional local hours */
	todays (names, today) {
		const tz = this.config.localTz, out = { timed: [], allDay: [] };
		for (const e of this.events) {
			if (!names.includes(e.calendarName)) continue;
			const s = new Date(+e.startDate), en = new Date(+e.endDate);
			if (e.fullDayEvent) {
				// all-day events are midnight-to-midnight in local time
				const sd = this.tzParts(s, tz).ymd, ed = this.tzParts(new Date(+e.endDate - 1), tz).ymd;
				if (sd <= today && today <= ed) out.allDay.push(e.title);
				continue;
			}
			const sp = this.tzParts(s, tz), ep = this.tzParts(en, tz);
			if (sp.ymd > today || ep.ymd < today) continue;
			const sh = sp.ymd < today ? 0 : sp.h + sp.m / 60;
			const eh = ep.ymd > today ? 24 : ep.h + ep.m / 60;
			if (eh <= sh) continue;
			out.timed.push({ title: e.title, sh, eh, label: this.shortT(s, tz), endLabel: this.shortT(en, tz) });
		}
		out.timed.sort((a, b) => a.sh - b.sh);
		return out;
	},

	/* greedy column packing for overlapping events in one lane */
	pack (list) {
		const cols = [];
		list.forEach((e) => {
			let c = cols.findIndex((end) => end <= e.sh + 1e-6);
			if (c === -1) { c = cols.length; cols.push(0); }
			cols[c] = e.eh; e.col = c;
		});
		list.forEach((e) => { e.ncol = Math.max(1, ...list.filter((o) => o.sh < e.eh && e.sh < o.eh).map((o) => o.col + 1)); });
		return list;
	},

	now () {
		const t = this.config.debugTime;
		if (!t) return new Date();
		const p = this.tzParts(new Date(), this.config.localTz), [h, m] = t.split(":").map(Number);
		return new Date(Date.now() + ((h - p.h) * 60 + (m - p.m)) * 60000);
	},
	hourLabel (h) {
		const hh = Math.floor(h + 1e-6), mm = Math.round((h - hh) * 60);
		return `${((hh + 11) % 12) + 1}${mm ? ":" + String(mm).padStart(2, "0") : ""}${hh < 12 || hh === 24 ? "a" : "p"}`;
	},
	span (h) {
		const n = Math.max(0.5, Math.round(h * 2) / 2), w = Math.floor(n);
		return `${w || ""}${n % 1 ? "½" : ""} hour${n <= 1 ? "" : "s"}`;
	},
	/* events still running or still to come, clipped to start at "now" */
	remaining (l, nowH) { return l.timed.filter((e) => e.eh > nowH).map((e) => ({ ...e, on: e.sh <= nowH, sh: Math.max(e.sh, nowH) })); },

	/* The rest of today, from "now" down. Empty stretches of breakHours or more are
	 * cut out and drawn as an axis break. Returns "" when nothing is left today. */
	timeline (lanes, nowH, maxH) {
		const cfg = this.config, W = 920, G = 90, lw = (W - G) / 2, lx = [G, G + lw + 10], BH = 64;
		const all = lanes.flat().sort((x, y) => x.sh - y.sh);
		if (!all.length) return "";
		const segs = [{ s: nowH, e: nowH, ev: [] }];
		all.forEach((e) => {
			let g = segs[segs.length - 1];
			if (e.sh - g.e >= cfg.breakHours) { g = { s: e.sh, e: e.sh, ev: [] }; segs.push(g); }
			g.e = Math.max(g.e, e.eh); g.ev.push(e); e.seg = g;
		});
		const shown = segs.reduce((t, g) => t + g.e - g.s, 0), breaks = segs.length - 1;
		const blkH = (e, pph) => Math.max((e.eh - e.sh) * pph - 6, 56);
		const measure = (pph) => segs.reduce((t, g) => t + (g.h = Math.max((g.e - g.s) * pph, 16, ...g.ev.map((e) => (e.sh - g.s) * pph + blkH(e, pph) + 6))), 0) + breaks * BH;
		let pph = cfg.hourPx, H = measure(pph);
		if (H > maxH && shown > 0) { pph = Math.max(36, (maxH - breaks * BH) / shown * 0.97); H = measure(pph); }

		let html = "", top = 0;
		segs.forEach((g, i) => {
			if (i) {
				html += `<div class="brk" style="top:${top}px;height:${BH}px"><i></i><span>${this.span(g.s - segs[i - 1].e)}</span><i></i></div>`;
				top += BH;
			}
			g.top = top;
			html += i ? `<div class="gl" style="top:${top}px"></div><div class="hr" style="top:${top - 10}px">${this.hourLabel(g.s)}</div>` : "<div class=\"hr nowlab\" style=\"top:-8px\">Now</div>";
			for (let t = Math.floor(g.s + 1e-6) + 1; t <= g.e + 1e-6; t++) {
				const y = g.top + (t - g.s) * pph;
				if (y - g.top < 30) continue;
				html += `<div class="gl" style="top:${y}px"></div><div class="hr" style="top:${y - 10}px">${this.hourLabel(t)}</div>`;
			}
			top += g.h;
		});
		const lane = (k) => this.pack(lanes[k] || []).map((e) => {
			const ht = blkH(e, pph), compact = ht < 84, w = (lw - 10) / e.ncol, left = lx[k] + e.col * w;
			return `<div class="blk${compact ? " compact" : ""}${e.on ? " on" : ""}${e.ncol > 1 ? " narrow" : ""}" style="top:${e.seg.top + (e.sh - e.seg.s) * pph + 3}px;height:${ht}px;left:${left}px;width:${w - (e.ncol > 1 ? 6 : 0)}px"><span>${e.on ? "until " + this.esc(e.endLabel) : this.esc(e.label)}</span>${this.esc(e.title)}</div>`;
		}).join("");
		html += lane(1) + lane(0) + "<div class=\"now\" style=\"top:0\"></div>";
		return `<div class="tl" style="height:${H}px">${html}</div>`;
	},

	/* Now playing: a still life along the bottom of the mirror. The turntable is two pre-rendered images
	 * (deck-under.png, deck-over.png); drawing it live in the browser cost the Pi a whole CPU core. The only motion
	 * is the album art spinning as the record's label. The album cover stands beside the deck, and the song sits
	 * underneath, set like a liner note. */
	player () {
		const t = this.track;
		if (!t || !t.title) return "";
		const spin = this.config.spinSeconds, phase = ((Date.now() / 1000) % spin).toFixed(2);   // phase from the clock, so a re-render never makes the label jump
		const art = t.art ? `<img class="spin" style="animation-duration:${spin}s;animation-delay:-${phase}s" src="${this.esc(t.art)}" alt="">` : "<div class=\"spin blank\"></div>";
		const size = t.title.length <= 20 ? 56 : t.title.length <= 30 ? 46 : 38;   // long titles get smaller type, so they are cut off less often
		return `<div class="np">
			<div class="stage">
				<div class="tt"><img class="under" src="${this.file("deck-under.png")}" alt=""><div class="label">${art}</div><img class="over" src="${this.file("deck-over.png")}" alt=""></div>
				${t.art ? `<div class="sleeve"><img src="${this.esc(t.art)}" alt=""></div>` : ""}
			</div>
			<div class="song"><span class="kicker">Now playing</span><div class="line"><span class="serif title" style="font-size:${size}px">${this.esc(t.title)}</span>${t.artist ? `<span class="artist" style="font-size:${Math.round(size * 0.64)}px">${this.esc(t.artist)}</span>` : ""}</div></div>
		</div>`;
	},

	/* one forecast marker: each city has its own shape */
	marker (shape, x, y, s, fill) {
		const o = `fill="${fill}" stroke="#000" stroke-width="3" paint-order="stroke"`;
		if (shape === "square") return `<rect x="${x - s}" y="${y - s}" width="${2 * s}" height="${2 * s}" ${o}/>`;
		if (shape === "triangle") return `<path d="M${x - s * 1.25} ${y - s} L${x + s * 1.25} ${y - s} L${x} ${y + s * 1.3} Z" ${o}/>`;
		return `<circle cx="${x}" cy="${y}" r="${s * 1.12}" ${o}/>`;
	},

	/* 7-day highs for each city as a line with shaped markers, a legend above,
	 * and the exact numbers (condition, high, low) in a row per city below */
	weatherHtml () {
		const P = this.weather && this.weather.places;
		if (!P || !P.length || !P[0].days.length) return "<div class=\"wx\"><div class=\"pending\">Forecast loading</div></div>";
		const days = P[0].days.slice(0, 7), n = days.length, W = 920, h = 180, cw = W / n;
		const his = P.flatMap((p) => p.days.slice(0, n).map((d) => d.hi)), lo = Math.min(...his) - 1, hi = Math.max(...his) + 1;
		// each city is nudged sideways a little, so markers with the same temperature sit side by side instead of on top of each other
		const xs = (i, k) => (i + 0.5) * cw + (k - (P.length - 1) / 2) * 11, ys = (t) => 16 + (h - 32) * (1 - (t - lo) / (hi - lo));
		const tdow = new Intl.DateTimeFormat("en-US", { timeZone: this.config.localTz, weekday: "short" }).format(this.now());
		let ti = days.findIndex((d) => d.dow === tdow); if (ti < 0) ti = 0;
		const key = (p) => `<svg class="key" viewBox="-10 -10 20 20">${this.marker(p.mark, 0, 0, 6, "#fff")}</svg>`;
		const lines = P.map((p, k) => `<polyline points="${p.days.slice(0, n).map((d, i) => `${xs(i, k)},${ys(d.hi)}`).join(" ")}" fill="none" stroke="#6a6a6a" stroke-width="2"/>`).join("");
		const marks = P.map((p, k) => p.days.slice(0, n).map((d, i) => this.marker(p.mark, xs(i, k), ys(d.hi), i === ti ? 8 : 6, i === ti ? "#fff" : "#b4b4b4")).join("")).join("");
		const rows = P.map((p) => `<div class="row"><span class="abbr">${this.esc(p.abbr || p.name.split(" ").map((w) => w[0]).join(""))}</span>${p.days.slice(0, n).map((d, i) => `<div class="cell${i === ti ? " today" : ""}">${this.icon(d.code)}<b>${d.hi}°</b><i>${d.lo}°</i></div>`).join("")}</div>`).join("");
		return `<div class="wx">
			<div class="legend">${P.map((p) => `<span>${key(p)}${this.esc(p.name)}</span>`).join("")}</div>
			<svg class="chart" viewBox="0 0 ${W} ${h}">${lines}${marks}</svg>
			<div class="days">${days.map((d, i) => `<div${i === ti ? " class=\"today\"" : ""}>${i === ti ? "<span class=\"tlab\">Today</span>" : this.esc(d.dow)}</div>`).join("")}</div>
			${rows}
		</div>`;
	},

	valuesRow (focus) { if (!this.config.values.length) return ""; return `<div class="values">${this.config.values.map((v, i) => `<span${i === focus ? " class=\"focus\"" : ""}>${this.esc(v)}</span>`).join("<i>·</i>")}</div>`; },

	clockHours (s) { const [h, m] = s.split(":").map(Number); return h + m / 60; },
	/* true when nowH is inside [start, end); handles windows that cross midnight and ones that don't */
	inWindow (nowH, start, end) { const s = this.clockHours(start), e = this.clockHours(end); return s <= e ? nowH >= s && nowH < e : nowH >= s || nowH < e; },
	isNight (nowH) { const w = this.config.windDown; return !!w && Array.isArray(w.steps) && w.steps.length > 0 && this.inWindow(nowH, w.start, w.end); },

	/* The evening screen. From windDown.start until windDown.end the mirror shows the rest of the evening as a short
	 * timeline of windDown.steps, then a break for sleep and whatever comes first in the morning. */
	night (now, nowH, focus, dateText, player) {
		const cfg = this.config, wd = cfg.windDown, tz = cfg.localTz, esc = (v) => this.esc(v), H = (v) => this.clockHours(v);
		const clock = (h) => { const hh = Math.floor(h + 1e-6), mm = Math.round((h - hh) * 60); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")}`; };
		const evening = nowH >= H(wd.start);                               // false in the small hours, after midnight
		const steps = wd.steps.map((st, i, a) => ({ ...st, sh: H(st.at), eh: i + 1 < a.length ? H(a[i + 1].at) : H(st.at) + 0.25 }));
		const left = evening ? steps.filter((st) => st.eh > nowH) : [];
		const PPH = 440;                                                   // a quarter of an hour is 110px tall
		let html = "<div class=\"hr nowlab\" style=\"top:-8px\">Now</div><div class=\"now\" style=\"top:0\"></div>", top = 0;
		left.forEach((st) => {
			const sh = Math.max(st.sh, nowH), y = Math.max((sh - nowH) * PPH, top), ht = Math.max((st.eh - sh) * PPH - 8, 58), on = st.sh <= nowH;
			if (y > 30) html += `<div class="gl" style="top:${y}px"></div><div class="hr" style="top:${y - 10}px">${clock(st.sh)}</div>`;
			html += `<div class="blk${ht < 84 ? " compact" : ""}" style="top:${y + 4}px;height:${ht}px"><span>${on ? "until " + clock(st.eh) : clock(st.sh)}</span>${esc(st.title)}${st.note && ht >= 84 ? `<em>${esc(st.note)}</em>` : ""}</div>`;
			top = y + 4 + ht;
		});
		html += `<div class="brk" style="top:${top + 12}px;height:70px"><i></i><span>sleep</span><i></i></div>`;
		top += 92;
		// "the morning" is tomorrow while it is still evening, and today once it is past midnight
		const d = this.tzParts(now, tz).ymd.split("-").map(Number), morning = new Date(Date.UTC(d[0], d[1] - 1, d[2] + (evening ? 1 : 0), 12));
		const mYmd = morning.toISOString().slice(0, 10), mDow = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(morning);
		const first = (names) => this.events.filter((e) => names.includes(e.calendarName) && !e.fullDayEvent && this.tzParts(new Date(+e.startDate), tz).ymd === mYmd).sort((a, b) => +a.startDate - +b.startDate)[0];
		const people = cfg.lanes.map((l) => [l.label, first(l.calendars)]).filter((x) => x[1]);
		const both = cfg.lanes.filter((l) => l.calendars.length).length > 1;
		html += `<div class="gl" style="top:${top}px"></div><div class="hr" style="top:${top - 10}px">${mDow}</div>`;
		if (!people.length) { html += `<div class="blk tomorrow compact" style="top:${top + 4}px;height:62px">Nothing on the calendar</div>`; top += 70; }
		people.forEach(([who, e]) => {
			html += `<div class="blk tomorrow" style="top:${top + 4}px;height:98px"><span>${esc(this.hm12(new Date(+e.startDate), tz))} ${evening ? "tomorrow" : "today"}${both ? " · " + who : ""}</span>${esc(e.title)}</div>`;
			top += 106;
		});
		// the footer: the morning's forecast for each city, the worst of their conditions in a word, and the value of that day
		const P = ((this.weather && this.weather.places) || []).filter((pl) => pl.days[evening ? 1 : 0]), day = (pl) => pl.days[evening ? 1 : 0];
		const word = (c) => c === 0 ? "clear" : c <= 2 ? "partly cloudy" : c === 3 ? "cloudy" : c <= 48 ? "fog" : (c >= 71 && c <= 77) || c === 85 || c === 86 ? "snow" : c >= 95 ? "storms" : "rain";
		const wx = P.length ? P.map((pl) => `<span><b>${day(pl).hi}°</b> ${esc(pl.abbr || pl.name)}</span>`).join("<i>·</i>") + `<i>·</i><span>${word(Math.max(...P.map((pl) => day(pl).code)))}</span><i>·</i>` : "";
		const [hm, ap] = this.hm12(now, tz).split(" ");
		return `${this.valuesRow(focus)}
			<div class="n-date lbl">${esc(dateText)}</div>
			<div class="n-time serif">${hm}<span>${ap || ""}</span></div>
			<div class="n-head serif">${evening && nowH < steps[steps.length - 1].sh ? "Time to wind down." : "Good night."}</div>
			<div class="tl" style="height:${top + 8}px">${html}</div>
			<div class="n-gap"></div>
			${player}
			<div class="n-foot"><span class="lbl">${evening ? "Tomorrow" : "Today"}</span>${cfg.values.length ? `${wx}<span><b>${esc(cfg.values[(focus + (evening ? 1 : 0)) % cfg.values.length])}</b></span>` : wx.replace(/<i>·<\/i>$/, "")}</div>`;
	},

	getDom () {
		const now = this.now(), tz = this.config.localTz, np = this.tzParts(now, tz), today = np.ymd, nowH = np.h + np.m / 60;
		const L = this.config.lanes.slice(0, 2), day = L.map((l) => this.todays(l.calendars, today));
		const wd = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long" }).format(now);
		const md = new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "long", day: "numeric" }).format(now);
		const lanes = day.map((d) => this.remaining(d, nowH));
		const status = (linked, left) => !linked ? "<div class=\"status dim\">Calendar not linked</div>" : left ? "" : "<div class=\"status\">Free for the rest of the day</div>";
		const allDay = (l) => l.allDay.length ? `<div class="allday">${this.esc(l.allDay.join(" · "))}</div>` : "";
		// the value of the day: one value glows, and it moves to the next one each day at local midnight
		const [yy, mm, dd] = today.split("-").map(Number), focus = Math.floor(Date.UTC(yy, mm - 1, dd) / 864e5) % Math.max(1, this.config.values.length);
		const player = this.player();
		const root = document.createElement("div");
		const night = this.isNight(nowH);
		const ns = this.config.nightShift; document.body.classList.toggle("nightshift", !!ns && this.inWindow(nowH, ns.start, ns.end));
		root.className = night ? "inkday night" : "inkday";
		if (night) { root.innerHTML = this.night(now, nowH, focus, `${wd} · ${md}`, player); return root; }
		root.innerHTML = `
			${this.valuesRow(focus)}
			<div class="date"><div class="lbl">${wd}</div><div class="serif md">${md}</div></div>
			<div class="clocks">${this.config.zones.map((zn) => `<div><div class="lbl">${this.esc(zn.name)}</div><div class="serif t">${this.hm12(now, zn.tz)}</div></div>`).join("")}</div>
			${this.weatherHtml()}
			<div class="lanes-hd"><span></span>${L.map((l, k) => `<div${k ? " style=\"padding-left:10px\"" : ""}><span class="lbl">${this.esc(l.label)}</span>${allDay(day[k])}${status(l.calendars.length, lanes[k].length)}</div>`).join("")}</div>
			${this.timeline(lanes, nowH, this.config.timelineHeight - (player ? this.config.playerHeight : 0))}
			${player}
			<div class="q">${this.quote ? `“${this.esc(this.quote.q)}”${this.quote.a && this.quote.a !== "Unknown" ? ` · ${this.esc(this.quote.a)}` : ""}` : ""}</div>`;
		return root;
	}
});

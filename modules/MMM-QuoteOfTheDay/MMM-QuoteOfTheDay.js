Module.register("MMM-QuoteOfTheDay", {
	defaults: { updateInterval: 60 * 60 * 1000, retryInterval: 30 * 1000 },
	start () {
		this.quote = null;
		this.fetch();
	},
	fetch () {
		this.sendSocketNotification("QOTD_FETCH");
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.fetch(), this.quote ? this.config.updateInterval : this.config.retryInterval);
	},
	getStyles () { return ["MMM-QuoteOfTheDay.css"]; },
	socketNotificationReceived (n, p) {
		if (n === "QOTD_RESULT") {
			const first = !this.quote;
			this.quote = p;
			this.updateDom(1000);
			if (first) this.fetch();
		}
	},
	getDom () {
		const w = document.createElement("div");
		w.className = "qotd";
		if (!this.quote) { w.innerHTML = "<span class=\"dimmed light small\">Loading quote…</span>"; return w; }
		const q = document.createElement("div"); q.className = "qotd-text light"; q.textContent = "“" + this.quote.q + "”";
		const a = document.createElement("div"); a.className = "qotd-author dimmed small"; a.textContent = this.quote.a;
		w.appendChild(q); w.appendChild(a); return w;
	}
});

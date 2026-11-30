const NodeHelper = require("node_helper");
module.exports = NodeHelper.create({
	cache: { day: null, quote: null },
	async socketNotificationReceived (n) {
		if (n !== "QOTD_FETCH") return;
		const today = new Date().toDateString();
		if (this.cache.day !== today || !this.cache.quote) {
			try {
				const r = await fetch("https://zenquotes.io/api/today");
				const j = await r.json();
				if (j && j[0] && j[0].q) this.cache = { day: today, quote: { q: j[0].q, a: j[0].a } };
			} catch (e) { console.error("[MMM-QuoteOfTheDay]", e.message); }
		}
		if (this.cache.quote) this.sendSocketNotification("QOTD_RESULT", this.cache.quote);
	}
});

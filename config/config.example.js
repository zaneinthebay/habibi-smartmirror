/* MagicMirror config for the InkDay mirror.
 * Copy to config/config.js and config/calendars.example.js to config/calendars.js, then edit.
 * Both copies are git-ignored because they hold private calendar URLs.
 *
 * MagicMirror evaluates this file from a string, so relative require() paths do not work.
 * global.root_path is the MagicMirror folder (for example /home/pi/MagicMirror). */
const cals = require(`${global.root_path}/config/calendars.js`);

const active = (list) => (list || []).filter((c) => c.url);
const laneA = active(cals.laneA), laneB = active(cals.laneB);

let config = {
	address: "localhost",
	port: 8080,
	basePath: "/",
	ipWhitelist: ["127.0.0.1", "::ffff:127.0.0.1", "::1"],
	useHttps: false,
	language: "en",
	locale: "en-US",
	logLevel: ["INFO", "LOG", "WARN", "ERROR"],
	timeFormat: 12,
	units: "imperial",

	modules: [
		{ module: "alert" },

		// Data source only: no position, so it renders nothing and just broadcasts CALENDAR_EVENTS.
		{
			module: "calendar",
			config: {
				maximumEntries: 100,
				maximumNumberOfDays: 2,
				broadcastPastEvents: true,
				fetchInterval: 5 * 60 * 1000,
				calendars: [...laneA, ...laneB].map((c) => ({ name: c.name, url: c.url, symbol: "calendar" }))
			}
		},

		// Full-screen layout. Every option is listed in the README; anything left out uses the module default.
		// Nested options (lanes, places, zones, windDown, nightShift) replace the default as a whole.
		{
			module: "MMM-InkDay",
			position: "fullscreen_above",
			config: {
				lanes: [
					{ label: "Person A", calendars: laneA.map((c) => c.name) },
					{ label: "Person B", calendars: laneB.map((c) => c.name) }
				],
				localTz: "America/New_York",
				zones: [
					{ name: "New York", tz: "America/New_York" },
					{ name: "London", tz: "Europe/London" }
				],
				// Example coordinates. Replace with your own cities (one to three work best).
				places: [
					{ name: "New York", abbr: "NYC", lat: 40.7128, lon: -74.0060, mark: "circle" },
					{ name: "London", abbr: "LDN", lat: 51.5074, lon: -0.1278, tz: "Europe/London", mark: "square" }
				],
				temperatureUnit: "fahrenheit",
				values: ["Value one", "Value two", "Value three", "Value four"]
			}
		}
	]
};

/*************** DO NOT EDIT THE LINE BELOW ***************/
if (typeof module !== "undefined") { module.exports = config; }

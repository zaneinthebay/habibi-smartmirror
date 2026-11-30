/* Private calendar feeds. Copy to config/calendars.js (git-ignored) and fill in the URLs.
 * Use the secret iCal (ICS) address of each calendar: Google Calendar > Settings > the calendar >
 * "Secret address in iCal format"; iCloud > Share Calendar > Public Calendar; Outlook > Publish calendar > ICS.
 * Treat these URLs like passwords: anyone with one can read that calendar.
 * Entries with an empty url are skipped, so a lane can start empty. `name` must be unique. */
module.exports = {
	laneA: [
		{ name: "a-personal", url: "" },
		{ name: "a-work", url: "" }
	],
	laneB: [
		{ name: "b-personal", url: "" }
	]
};

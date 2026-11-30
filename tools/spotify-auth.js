#!/usr/bin/env node
/* One-time Spotify sign-in for the now-playing band (PKCE, no client secret).
 *
 *   node tools/spotify-auth.js <client_id> [output file]
 *
 * 1. Create an app at https://developer.spotify.com/dashboard with the redirect URI
 *    http://127.0.0.1:8888/callback (Spotify does not accept "localhost"), API: Web API.
 * 2. Run this script on any computer with Node 18+ and a browser, open the printed URL, approve.
 * 3. It writes { client_id, refresh_token } to the output file (default ./spotify.json, mode 600).
 *    Copy that file to ~/MagicMirror/config/spotify.json on the Pi.
 * Nothing is sent anywhere except Spotify's own accounts server. */
const http = require("http");
const crypto = require("crypto");
const fs = require("fs");

const [clientId, out = "spotify.json"] = process.argv.slice(2);
if (!clientId) { console.error("usage: node tools/spotify-auth.js <client_id> [output file]"); process.exit(1); }

const PORT = 8888, REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPE = "user-read-currently-playing user-read-playback-state";
const b64url = (buf) => buf.toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const verifier = b64url(crypto.randomBytes(64));                       // 86 chars, within the 43-128 limit
const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
const state = b64url(crypto.randomBytes(16));

const authUrl = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
	client_id: clientId, response_type: "code", redirect_uri: REDIRECT,
	code_challenge_method: "S256", code_challenge: challenge, scope: SCOPE, state
});

const server = http.createServer(async (req, res) => {
	const u = new URL(req.url, REDIRECT);
	if (u.pathname !== "/callback") { res.writeHead(404); return res.end(); }
	const fail = (msg) => { res.writeHead(400, { "Content-Type": "text/plain" }); res.end(msg); console.error(msg); server.close(); process.exitCode = 1; };
	if (u.searchParams.get("state") !== state) return fail("State mismatch, start again.");
	if (u.searchParams.get("error")) return fail(`Spotify said: ${u.searchParams.get("error")}`);
	try {
		const r = await fetch("https://accounts.spotify.com/api/token", {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({ grant_type: "authorization_code", code: u.searchParams.get("code"), redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier })
		});
		const j = await r.json();
		if (!r.ok || !j.refresh_token) return fail(`Token exchange failed: ${j.error_description || j.error || r.status}`);
		fs.writeFileSync(out, JSON.stringify({ client_id: clientId, refresh_token: j.refresh_token }, null, 2) + "\n", { mode: 0o600 });
		res.writeHead(200, { "Content-Type": "text/plain" });
		res.end("Done. You can close this tab.");
		console.log(`Wrote ${out}. Copy it to ~/MagicMirror/config/spotify.json on the mirror.`);
		server.close();
	} catch (e) { fail(`Token exchange failed: ${e.message}`); }
});

server.listen(PORT, "127.0.0.1", () => console.log(`Open this URL in a browser on this computer:\n\n${authUrl}\n`));

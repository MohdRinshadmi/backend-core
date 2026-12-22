/**
 * The authorization code flow with PKCE, with both sides simulated in one file.
 * Run: npx tsx 02-authentication-authorization/06-oauth2/code/pkce-flow.ts
 */
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";

const rand = () => randomBytes(32).toString("base64url");
const s256 = (v: string) => createHash("sha256").update(v).digest("base64url");

// ── Authorization server ────────────────────────────────────────────────
const clients = new Map([["print-shop", { redirectUris: ["https://print.example/cb"], scopes: ["photos.read"] }]]);
type Grant = { clientId: string; redirectUri: string; challenge: string; userId: number; scope: string; expires: number };
const codes = new Map<string, Grant>();

function authorize(url: string, userId: number): string { // steps 2–4: user is logged in and consents
  const q = new URL(url).searchParams;
  const client = clients.get(q.get("client_id") ?? "");
  const redirectUri = q.get("redirect_uri") ?? "";
  // Never redirect to an address we have not registered, even to report an error
  if (!client || !client.redirectUris.includes(redirectUri)) throw new Error("invalid client or redirect_uri");
  if (q.get("code_challenge_method") !== "S256") throw new Error("PKCE required");
  const scope = (q.get("scope") ?? "").split(" ").filter((s) => client.scopes.includes(s)).join(" ");
  const code = rand();
  codes.set(code, { clientId: q.get("client_id")!, redirectUri, challenge: q.get("code_challenge")!, userId, scope, expires: Date.now() + 60_000 });
  return `${redirectUri}?code=${code}&state=${q.get("state")}`;
}

function token(p: { code: string; clientId: string; redirectUri: string; verifier: string }) { // step 6
  const g = codes.get(p.code);
  codes.delete(p.code); // single use, even when a check below fails
  if (!g || g.expires < Date.now() || g.clientId !== p.clientId || g.redirectUri !== p.redirectUri) throw new Error("invalid_grant");
  if (s256(p.verifier) !== g.challenge) throw new Error("invalid_grant: PKCE");
  return { access_token: rand(), token_type: "Bearer", expires_in: 600, scope: g.scope };
}

// ── Client ──────────────────────────────────────────────────────────────
const clientId = "print-shop";
const redirectUri = "https://print.example/cb";
function start() { // step 1
  const session = { verifier: rand(), state: rand() };
  const q = new URLSearchParams({
    response_type: "code", client_id: clientId, redirect_uri: redirectUri, scope: "photos.read photos.delete",
    state: session.state, code_challenge: s256(session.verifier), code_challenge_method: "S256",
  });
  return { session, url: `https://auth.example/authorize?${q}` };
}
function callback(url: string, session: { verifier: string; state: string }) { // step 5
  const q = new URL(url).searchParams;
  if (q.get("state") !== session.state) throw new Error("state mismatch");
  return token({ code: q.get("code")!, clientId, redirectUri, verifier: session.verifier });
}

const a = start();
const back = authorize(a.url, 42);
const tokens = callback(back, a.session);
assert.equal(tokens.scope, "photos.read"); // the unregistered scope was dropped
assert.throws(() => callback(back, a.session), /invalid_grant/); // a code works once

const b = start();
const stolen = new URL(authorize(b.url, 42)).searchParams.get("code")!;
assert.throws(() => token({ code: stolen, clientId, redirectUri, verifier: "guess" }), /PKCE/);

const attacker = authorize(start().url, 666); // attacker sends the victim their own callback link
assert.throws(() => callback(attacker, start().session), /state/);
assert.throws(() => authorize(start().url.replace("print.example", "evil.example"), 42), /redirect_uri/);
console.log("flow completed; blocked code reuse, code theft, login CSRF and an open redirect");

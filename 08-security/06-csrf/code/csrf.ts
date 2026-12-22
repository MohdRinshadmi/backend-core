/**
 * A foreign page makes the browser send requests with the user's cookie. Four defences, tried one by one.
 * Run: npx tsx 08-security/06-csrf/code/csrf.ts
 */
import http from "node:http";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

const SHOP = "https://shop.example", EVIL = "https://evil.example", BLOG = "https://blog.shop.example"; // BLOG: same site, other origin
type SameSite = "None" | "Lax" | "Strict";
interface Config { sameSite: SameSite; fetchMetadata?: boolean; token?: boolean }

// ── Token: tied to the session, so a token of the attacker's own session is useless
const key = randomBytes(32);
const tokenFor = (session: string, random = randomBytes(16).toString("hex")) => `${random}.${createHmac("sha256", key).update(`${session.length}!${session}!${random}`).digest("hex")}`;
function tokenValid(session: string, token: string) {
  const want = Buffer.from(tokenFor(session, token.split(".")[0])), got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

// ── The server
let balance = 1000, config: Config;
const server = http.createServer(async (req, res) => {
  const session = /session=(\w+)/.exec(req.headers.cookie ?? "")?.[1];
  if (!session) return res.writeHead(401).end();
  const changes = !["GET", "HEAD", "OPTIONS"].includes(req.method!);
  if (changes && config.fetchMetadata) {
    const site = req.headers["sec-fetch-site"];
    const ok = site ? site === "same-origin" : req.headers.origin === SHOP; // older browsers: compare Origin
    if (!ok) return res.writeHead(403).end();
  }
  let body = "";
  for await (const chunk of req) body += chunk;
  if (changes && config.token && !tokenValid(session, new URLSearchParams(body).get("csrf") ?? "")) return res.writeHead(403).end();
  if (req.method === "POST" && req.url === "/transfer") balance -= 100;
  if (req.url === "/transfer-by-get") balance -= 100; // a bug: GET must not change anything
  res.end("ok");
});
await new Promise<void>((r) => server.listen(0, r));
const port = (server.address() as AddressInfo).port;

// ── The browser: decides whether the cookie goes along, and says honestly where the request comes from
const site = (o: string) => o.split("//")[1].split(".").slice(-2).join(".");
async function browser(from: string, o: { method: "GET" | "POST"; path?: string; topLevel: boolean; body?: string; oldBrowser?: boolean }) {
  const sameSite = site(from) === site(SHOP);
  const sends = sameSite || config.sameSite === "None" || (config.sameSite === "Lax" && o.topLevel && o.method === "GET");
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
  if (o.method === "POST") headers.Origin = from;
  if (!o.oldBrowser) headers["Sec-Fetch-Site"] = from === SHOP ? "same-origin" : sameSite ? "same-site" : "cross-site";
  if (sends) headers.Cookie = "session=ada";
  const before = balance;
  const r = await new Promise<number>((resolve) => http.request({ port, method: o.method, path: o.path ?? "/transfer", headers }, (res) => { res.resume(); resolve(res.statusCode!); }).end(o.body));
  return { status: r, lost: before - balance };
}

const attacks: Record<string, () => ReturnType<typeof browser>> = {
  "hidden form (POST)": () => browser(EVIL, { method: "POST", topLevel: true, body: "to=eve" }),
  "link to a GET": () => browser(EVIL, { method: "GET", path: "/transfer-by-get", topLevel: true }),
  "from a subdomain": () => browser(BLOG, { method: "POST", topLevel: true, body: "to=eve" }),
  "with eve's token": () => browser(EVIL, { method: "POST", topLevel: true, body: `csrf=${tokenFor("eve")}` }),
};
const setups: Record<string, Config> = {
  "no defence": { sameSite: "None" },
  "SameSite=Lax": { sameSite: "Lax" },
  "SameSite=Strict": { sameSite: "Strict" },
  "Sec-Fetch-Site": { sameSite: "None", fetchMetadata: true },
  "token": { sameSite: "None", token: true },
  "Lax + Sec-Fetch-Site": { sameSite: "Lax", fetchMetadata: true },
};
console.log("money lost".padEnd(22) + Object.keys(attacks).map((a) => a.padEnd(20)).join(""));
const table: Record<string, number[]> = {};
for (const [name, c] of Object.entries(setups)) {
  config = c;
  table[name] = [];
  for (const attack of Object.values(attacks)) table[name].push((await attack()).lost);
  console.log(name.padEnd(22) + table[name].map((n) => (n ? `${n}` : "-").padEnd(20)).join(""));
}
assert.deepEqual(table["no defence"], [100, 100, 100, 100]);
assert.deepEqual(table["SameSite=Lax"], [0, 100, 100, 0]); // GET and the subdomain remain
assert.deepEqual(table["SameSite=Strict"], [0, 0, 100, 0]);
assert.deepEqual(table["Sec-Fetch-Site"], [0, 100, 0, 0]); // no defence saves a GET that changes something
assert.deepEqual(table["token"], [0, 100, 0, 0]);
assert.deepEqual(table["Lax + Sec-Fetch-Site"], [0, 100, 0, 0]);

// Honest use still works, in old browsers as well
config = { sameSite: "Lax", fetchMetadata: true, token: true };
const body = `to=bob&csrf=${tokenFor("ada")}`;
assert.deepEqual(await browser(SHOP, { method: "POST", topLevel: true, body }), { status: 200, lost: 100 });
assert.deepEqual(await browser(SHOP, { method: "POST", topLevel: true, body, oldBrowser: true }), { status: 200, lost: 100 });
assert.equal((await browser(EVIL, { method: "POST", topLevel: true, body: "to=eve", oldBrowser: true })).status, 401); // Lax: without a cookie
console.log("\nthe shop's own form works, also in a browser without Sec-Fetch-Site");
server.close();
server.closeAllConnections();

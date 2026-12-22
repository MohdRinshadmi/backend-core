/**
 * A server that sends security headers with a fresh nonce per page, and a small model of what a browser then allows.
 * Run: npx tsx 08-security/04-csp-and-security-headers/code/headers.ts
 */
import http from "node:http";
import { createHash, randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

// ── The browser's side: may this script run? A small part of the real rules
type Script = { inline: string; nonce?: string } | { src: string; nonce?: string } | { handler: string } | { src: string; loadedByTrusted: true };
function allowed(csp: string, page: string, s: Script): boolean {
  const rules = Object.fromEntries(csp.split(";").map((d) => d.trim().split(/\s+/)).map(([name, ...v]) => [name, v]));
  const list: string[] | undefined = rules["script-src"] ?? rules["default-src"];
  if (!list) return true; // no rule, no protection
  const strict = list.includes("'strict-dynamic'");
  if ("nonce" in s && s.nonce && list.includes(`'nonce-${s.nonce}'`)) return true;
  if ("loadedByTrusted" in s && strict) return true;
  const strong = list.some((x) => /^'(nonce|sha256)-/.test(x));
  if ("inline" in s) return list.includes(`'sha256-${createHash("sha256").update(s.inline).digest("base64")}'`) || (!strong && list.includes("'unsafe-inline'"));
  if ("handler" in s) return !strong && list.includes("'unsafe-inline'"); // onclick="…" cannot carry a nonce
  if (strict) return false; // lists of hosts are ignored
  const origin = new URL(s.src, page).origin;
  return list.some((x) => x === "*" || (x === "'self'" && origin === new URL(page).origin) || x === origin || (x === "https:" && origin.startsWith("https:")));
}

// ── The server's side
const policy = (nonce: string) => [
  `script-src 'nonce-${nonce}' 'strict-dynamic'`,
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join("; ");
const server = http.createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff").setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains").setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (req.url === "/api") {
    res.setHeader("Content-Type", "application/json").setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    return res.end("{}");
  }
  const nonce = randomBytes(16).toString("base64"); // new for every answer
  res.setHeader("Content-Type", "text/html; charset=utf-8").setHeader("Content-Security-Policy", policy(nonce));
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin").setHeader("Cache-Control", "no-store");
  res.end(`<script nonce="${nonce}">start()</script><p>Comment: <script>steal()</script></p>`); // the second one is an XSS bug
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;

// 1. Our script runs, the injected one does not
const page = await fetch(base);
const csp = page.headers.get("content-security-policy")!;
const body = await page.text();
console.log(csp.replaceAll("; ", ";\n  "));
const scripts = [...body.matchAll(/<script(?: nonce="([^"]+)")?>(.*?)<\/script>/g)].map(([, nonce, inline]) => ({ inline, nonce }));
const verdict = scripts.map((s) => `${s.inline}: ${allowed(csp, base, s) ? "runs" : "blocked"}`);
console.log("\n" + verdict.join("\n"));
assert.deepEqual(verdict, ["start(): runs", "steal(): blocked"]);
assert.ok(!allowed(csp, base, { handler: "steal()" })); // <img onerror=…>
assert.ok(!allowed(csp, base, { src: "https://evil.example/x.js" }));
assert.ok(allowed(csp, base, { src: "https://maps.example/api.js", loadedByTrusted: true })); // strict-dynamic

// 2. The nonce has to be new each time. An old one is worth nothing
const again = (await fetch(base)).headers.get("content-security-policy")!;
assert.notEqual(again, csp);
assert.ok(!allowed(again, base, { inline: "steal()", nonce: scripts[0].nonce }));

// 3. Policies that look strict and are not
const weak: [string, string, Script][] = [
  ["unsafe-inline", "script-src 'self' 'unsafe-inline'", { inline: "steal()" }],
  ["any https", "script-src https:", { src: "https://evil.example/x.js" }],
  ["no script rule", "img-src 'self'", { inline: "steal()" }],
  ["shared CDN", "script-src https://cdn.example", { src: "https://cdn.example/uploaded-by-anyone.js" }],
];
console.log("\nthese policies let the attack through:");
for (const [name, p, s] of weak) { console.log(`  ${name.padEnd(15)} ${p}`); assert.ok(allowed(p, base, s), name); }
assert.ok(!allowed(`script-src 'unsafe-inline' 'nonce-abc'`, base, { inline: "steal()" })); // a nonce switches unsafe-inline off

// 4. A check for the pipeline
function audit(h: Headers): string[] {
  const c = h.get("content-security-policy") ?? "", problems: string[] = [];
  if (!c) problems.push("no CSP");
  if (/'unsafe-inline'/.test(c) && !/'(nonce|sha256)-/.test(c)) problems.push("CSP allows inline scripts");
  if (!/frame-ancestors/.test(c) && !h.has("x-frame-options")) problems.push("can be framed (clickjacking)");
  if (h.get("x-content-type-options") !== "nosniff") problems.push("no nosniff");
  if (Number(/max-age=(\d+)/.exec(h.get("strict-transport-security") ?? "")?.[1] ?? 0) < 15_552_000) problems.push("HSTS missing or too short");
  if (h.has("x-powered-by")) problems.push("X-Powered-By tells what you run");
  return problems;
}
const typical = new Headers({ "x-powered-by": "Express", "content-security-policy": "default-src 'self' 'unsafe-inline'" });
console.log("\naudit of a typical app:", audit(typical));
assert.equal(audit(typical).length, 5);
for (const path of ["/", "/api"]) assert.deepEqual(audit((await fetch(base + path)).headers), []);
server.close();
server.closeAllConnections();

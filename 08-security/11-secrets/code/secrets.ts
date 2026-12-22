/**
 * Secrets that do not slip into logs, a scanner that finds them in files, and a change of key without an outage.
 * Run: npx tsx 08-security/11-secrets/code/secrets.ts
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { inspect } from "node:util";
import assert from "node:assert/strict";

// 1. A wrapper that shows its content only when asked by name
class Secret {
  #value: string;
  constructor(value: string) { this.#value = value; }
  reveal() { return this.#value; }
  toString() { return "[secret]"; }
  toJSON() { return "[secret]"; }
  [inspect.custom]() { return "[secret]"; }
}

// 2. Read everything at the start, and stop with a clear message if something is missing
function loadConfig(env: Record<string, string | undefined>) {
  const problems: string[] = [];
  const need = (name: string, ok: (v: string) => boolean, rule: string) => {
    const v = env[name];
    if (!v) problems.push(`${name} is missing`);
    else if (!ok(v)) problems.push(`${name} ${rule}`); // never print the value itself
    return v ?? "";
  };
  const config = {
    databaseUrl: new Secret(need("DATABASE_URL", (v) => v.startsWith("postgres://"), "must start with postgres://")),
    signingKey: new Secret(need("SIGNING_KEY", (v) => v.length >= 32 && !/changeme|example/i.test(v), "must have 32 characters and not be a placeholder")),
    port: Number(need("PORT", (v) => /^\d+$/.test(v), "must be a number")),
  };
  if (problems.length) throw new Error("configuration: " + problems.join("; "));
  return config;
}
const dbUrl = "postgres://app:hunter2-hunter2@db/shop";
const config = loadConfig({ DATABASE_URL: dbUrl, SIGNING_KEY: randomBytes(32).toString("hex"), PORT: "3000" });
for (const shown of [JSON.stringify(config), inspect(config, { depth: 9 }), `${config.databaseUrl}`]) assert.ok(!shown.includes("hunter2"));
assert.equal(config.databaseUrl.reveal(), dbUrl);
console.log("logged by accident:", config);
assert.throws(() => loadConfig({ SIGNING_KEY: "changeme".repeat(5), PORT: "3000" }), (e: Error) => {
  console.log("at the start:", e.message);
  return /DATABASE_URL is missing/.test(e.message) && /SIGNING_KEY must/.test(e.message) && !e.message.includes("changeme");
});

// 3. Secrets also come in through other people's objects. Cover the fields by name
const sensitive = /^(authorization|cookie|set-cookie|password|token|secret|api[-_]?key)$/i;
const redact = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(redact)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sensitive.test(k) ? "[redacted]" : redact(x)]))
      : v;
const line = JSON.stringify(redact({ path: "/login", headers: { Authorization: "Bearer abc", accept: "*/*" }, body: { user: "ada", password: "p4ss" }, note: "password is p4ss" }));
console.log("\nrequest log:", line);
assert.ok(!line.includes("Bearer abc"));
assert.ok(line.includes("password is p4ss")); // a secret inside free text is not found: so do not log bodies at all

// 4. A scanner for files: known forms, plus "looks random"
const entropy = (s: string) => { let h = 0; for (const c of new Set(s)) { const p = s.split(c).length - 1; h -= (p / s.length) * Math.log2(p / s.length); } return h; };
const forms: [string, RegExp][] = [
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["private key", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ["password in URL", /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:[^\s:/@$]+@/i],
];
function scan(text: string) {
  return text.split("\n").flatMap((l, i) => {
    const known = forms.find(([, r]) => r.test(l));
    if (known) return [`line ${i + 1}: ${known[0]}`];
    const value = /(?:key|token|secret|password)\w*["']?\s*[:=]\s*["']([^"']{16,})["']/i.exec(l)?.[1];
    return value && entropy(value) > 3.5 ? [`line ${i + 1}: looks random (${entropy(value).toFixed(1)} bits per character)`] : [];
  });
}
const source = [ // put together here, so that real scanners do not complain about this file
  `const aws = "AKIA${"IOSFODNN7EXAMPLE"}";`,
  `const apiKey = "${randomBytes(24).toString("base64url")}";`,
  `const secret = process.env.SECRET;`,
  `const tokenHelp = "aaaaaaaaaaaaaaaaaaaaaaaa";`,
  `db.connect("postgres://app:${"hunter2"}@db/shop");`,
].join("\n");
const findings = scan(source);
console.log("\nscanner:\n  " + findings.join("\n  "));
assert.deepEqual(findings.map((f) => f.slice(0, 6)), ["line 1", "line 2", "line 5"]);

// 5. Changing a key without an outage: sign with one, accept two for a while
class Signer {
  private keys = new Map<string, Buffer>();
  private current = "";
  add(id: string) { this.keys.set(id, randomBytes(32)); }
  use(id: string) { assert.ok(this.keys.has(id)); this.current = id; }
  remove(id: string) { this.keys.delete(id); }
  private mac(id: string, text: string) { return createHmac("sha256", this.keys.get(id)!).update(text).digest("base64url"); }
  sign(text: string) { return `${text}.${this.current}.${this.mac(this.current, text)}`; }
  verify(token: string) {
    const [text, id, mac] = token.split(".");
    if (!this.keys.has(id)) return false;
    const want = Buffer.from(this.mac(id, text)), got = Buffer.from(mac ?? "");
    return want.length === got.length && timingSafeEqual(want, got);
  }
}
const signer = new Signer();
signer.add("k1");
signer.use("k1");
const oldToken = signer.sign("ada");
const log: string[] = [];
const step = (what: string, act: () => void) => { act(); log.push(`${what.padEnd(22)} old token ${signer.verify(oldToken) ? "valid  " : "invalid"}  new token ${signer.verify(signer.sign("bob")) ? "valid" : "invalid"}`); };
step("1. add k2", () => signer.add("k2")); // every server has to know it before the first one uses it
step("2. sign with k2", () => signer.use("k2"));
step("3. wait, remove k1", () => signer.remove("k1")); // once the last token signed with k1 has expired
console.log("\n" + log.join("\n"));
assert.deepEqual(log.map((l) => /old token (\w+)/.exec(l)![1]), ["valid", "valid", "invalid"]);
assert.ok(log.every((l) => l.endsWith("new token valid")));

// 6. Short-lived access instead of passwords that live for ever
let now = 0;
const leases = new Map<string, number>();
const issue = (seconds: number) => { const user = "tmp_" + randomBytes(4).toString("hex"); leases.set(user, now + seconds); return user; };
const login = (user: string) => (leases.get(user) ?? 0) > now;
const stolen = issue(900);
assert.ok(login(stolen));
now = 901;
assert.ok(!login(stolen));
console.log("\na stolen database login is worth nothing after 15 minutes");

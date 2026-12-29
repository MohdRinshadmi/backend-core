/**
 * Configuration that fails at startup instead of in production at 3 a.m.: ad-hoc `process.env` reads against one
 * validated schema, layered sources with provenance, and a dynamic config reload with and without "last known good".
 * Run: npx tsx 14-production-engineering/01-configuration/code/config.ts
 */
import assert from "node:assert/strict";

type Env = Record<string, string | undefined>;

// Six mistakes that really happen in deploy manifests.
const brokenEnv: Env = {
  // DATABASE_URL is missing entirely
  PORT: "80800", //                    out of range
  DB_POOL_MAX: "2O", //                letter O, not zero
  REQUEST_TIMEOUT: "5000", //          the app reads REQUEST_TIMEOUT_MS
  ENABLE_EMAILS: "false", //           a non-empty string is truthy
  LOG_LEVEL: "verbose", //             not a level the logger knows
};

// ── 1a. Ad-hoc reads scattered through the code ──
function adHoc(env: Env) {
  return {
    databaseUrl: env.DATABASE_URL, //                                    undefined until the first query
    port: Number(env.PORT ?? 3000),
    dbPoolMax: Number(env.DB_POOL_MAX ?? 10) || 10, //                   NaN quietly becomes 10
    requestTimeoutMs: Number(env.REQUEST_TIMEOUT_MS ?? 30000), //        the typo is invisible: 30 s default
    enableEmails: Boolean(env.ENABLE_EMAILS), //                         "false" -> true
    logLevel: env.LOG_LEVEL ?? "info",
  };
}
const a = adHoc(brokenEnv);
const outcomes = {
  "DATABASE_URL missing": a.databaseUrl === undefined ? "crashes later, on the first query" : "ok",
  "PORT=80800": "crashes later, when listen() throws",
  "DB_POOL_MAX=2O": a.dbPoolMax === 10 ? "silently wrong: pool of 10" : "?",
  "REQUEST_TIMEOUT (typo)": a.requestTimeoutMs === 30000 ? "silently wrong: 30 s timeout" : "?",
  "ENABLE_EMAILS=false": a.enableEmails ? "silently wrong: emails ON" : "?",
  "LOG_LEVEL=verbose": "silently wrong: logger falls back or throws on first log",
};
const silent = Object.values(outcomes).filter((o) => o.startsWith("silently")).length;
const late = Object.values(outcomes).filter((o) => o.startsWith("crashes later")).length;
console.log("1. Six mistakes in the environment, ad-hoc process.env reads");
for (const [k, v] of Object.entries(outcomes)) console.log(`   ${k.padEnd(24)} ${v}`);
console.log(`   caught at startup: 0   crash later: ${late}   silently wrong: ${silent}`);
assert.equal(silent, 4); assert.equal(late, 2);

// ── 1b. One schema, validated once, at startup ──
type Field = { env: string; type: "string" | "int" | "bool" | "enum"; required?: boolean; default?: unknown; min?: number; max?: number; values?: string[]; secret?: boolean };
const schema: Record<string, Field> = {
  databaseUrl: { env: "DATABASE_URL", type: "string", required: true, secret: true },
  port: { env: "PORT", type: "int", default: 3000, min: 1, max: 65535 },
  dbPoolMax: { env: "DB_POOL_MAX", type: "int", default: 10, min: 1, max: 100 },
  requestTimeoutMs: { env: "REQUEST_TIMEOUT_MS", type: "int", default: 5000, min: 100, max: 60000 },
  enableEmails: { env: "ENABLE_EMAILS", type: "bool", default: false },
  logLevel: { env: "LOG_LEVEL", type: "enum", default: "info", values: ["debug", "info", "warn", "error"] },
};
function loadConfig(env: Env, s = schema) {
  const errors: string[] = [];
  const out: Record<string, unknown> = {};
  const known = new Set(Object.values(s).map((f) => f.env));
  for (const [key, f] of Object.entries(s)) {
    const raw = env[f.env];
    if (raw === undefined || raw === "") {
      if (f.required) errors.push(`${f.env} is required`); else out[key] = f.default;
      continue;
    }
    if (f.type === "int") {
      if (!/^-?\d+$/.test(raw)) { errors.push(`${f.env}="${raw}" is not an integer`); continue; }
      const n = Number(raw);
      if (n < f.min! || n > f.max!) { errors.push(`${f.env}=${n} is outside ${f.min}..${f.max}`); continue; }
      out[key] = n;
    } else if (f.type === "bool") {
      if (!["true", "false", "1", "0"].includes(raw)) { errors.push(`${f.env}="${raw}" must be true or false`); continue; }
      out[key] = raw === "true" || raw === "1";
    } else if (f.type === "enum") {
      if (!f.values!.includes(raw)) { errors.push(`${f.env}="${raw}" must be one of ${f.values!.join(", ")}`); continue; }
      out[key] = raw;
    } else out[key] = raw;
  }
  // Unknown variables with the app's prefix-like shape are probably typos of known ones.
  for (const name of Object.keys(env)) {
    if (known.has(name)) continue;
    const close = [...known].find((k) => k.startsWith(name) || name.startsWith(k));
    if (close) errors.push(`${name} is not a known setting. Did you mean ${close}?`);
  }
  if (errors.length) throw new Error(`Invalid configuration (${errors.length} problems):\n     - ${errors.join("\n     - ")}`);
  return Object.freeze(out);
}
console.log("\n   The same environment through one validated schema at startup:");
let caught = 0;
try { loadConfig(brokenEnv); } catch (e) { const msg = (e as Error).message; caught = msg.split("\n").length - 1; console.log(`   ${msg}`); }
const emailsOnly = loadConfig({ DATABASE_URL: "postgres://db/app", ENABLE_EMAILS: brokenEnv.ENABLE_EMAILS });
console.log(`   caught at startup: ${caught} of 6, in one message, before the process takes traffic`);
console.log(`   the sixth is no longer a mistake: ENABLE_EMAILS="false" is parsed as ${emailsOnly.enableEmails}`);
assert.equal(caught, 5); assert.equal(emailsOnly.enableEmails, false);
const good = loadConfig({ DATABASE_URL: "postgres://db/app", ENABLE_EMAILS: "false" });
assert.equal(good.enableEmails, false); assert.equal(good.port, 3000);
assert.ok(Object.isFrozen(good));

// ── 2. Layered sources, and knowing where each value came from ──
const layers: [string, Record<string, unknown>][] = [
  ["defaults", { port: 3000, logLevel: "info", dbPoolMax: 10, requestTimeoutMs: 5000 }],
  ["config/production.json", { dbPoolMax: 20, requestTimeoutMs: 3000 }],
  ["environment", { logLevel: "warn", dbPoolMax: 25 }],
  ["command line", { logLevel: "debug" }],
];
const merged: Record<string, { value: unknown; from: string }> = {};
for (const [name, values] of layers) for (const [k, v] of Object.entries(values)) merged[k] = { value: v, from: name };
console.log("\n2. Four layers, later wins. Print the source of each value at startup:");
for (const [k, { value, from }] of Object.entries(merged)) console.log(`   ${k.padEnd(18)} = ${String(value).padEnd(6)} (from ${from})`);
assert.deepEqual(merged.dbPoolMax, { value: 25, from: "environment" });
assert.deepEqual(merged.logLevel, { value: "debug", from: "command line" });
assert.deepEqual(merged.port, { value: 3000, from: "defaults" });

// ── 3. Dynamic config: a bad push, with and without "last known good" ──
// 60 instances poll a config store. At t=100 s someone pushes requestTimeoutMs: 0 (meant to type 2000).
type Dyn = { requestTimeoutMs: number };
const validateDyn = (d: Dyn) => Number.isInteger(d.requestTimeoutMs) && d.requestTimeoutMs >= 100 && d.requestTimeoutMs <= 60000;
function simulate(guarded: boolean) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const instances = Array.from({ length: 60 }, () => ({ cfg: { requestTimeoutMs: 2000 } as Dyn, nextPoll: rnd() * 30 }));
  let store: Dyn = { requestTimeoutMs: 2000 };
  let failed = 0, total = 0, rejected = 0;
  for (let t = 0; t < 400; t++) {
    if (t === 100) store = { requestTimeoutMs: 0 };
    if (t === 300) store = { requestTimeoutMs: 2000 }; // the fix is pushed 200 s later
    for (const inst of instances) {
      if (t >= inst.nextPoll) {
        inst.nextPoll = t + 30;
        if (!guarded || validateDyn(store)) inst.cfg = { ...store }; else rejected++;
      }
      for (let r = 0; r < 10; r++) { total++; if (inst.cfg.requestTimeoutMs < 50) failed++; } // every request times out at once
    }
  }
  return { failed, total, rejected };
}
const unguarded = simulate(false), guarded = simulate(true);
console.log("\n3. 60 instances poll a config store. A push sets requestTimeoutMs: 0 for 200 s:");
console.log(`   applied as-is:                    ${unguarded.failed.toLocaleString("en-US")} of ${unguarded.total.toLocaleString("en-US")} requests failed`);
console.log(`   validated, keep last known good:  ${guarded.failed} failed, ${guarded.rejected} reloads rejected and logged`);
assert.ok(unguarded.failed > 100_000 && guarded.failed === 0 && guarded.rejected > 0);

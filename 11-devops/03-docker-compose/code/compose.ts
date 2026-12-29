/**
 * What Docker Compose does for you, and what not: "started" is not "ready", startup order with conditions,
 * which data survives `down`, and how containers find each other by name.
 * Run: npx tsx 11-devops/03-docker-compose/code/compose.ts
 */
import net, { type AddressInfo } from "node:net";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const freePort = async () => { const s = net.createServer().listen(0, "127.0.0.1"); await once(s, "listening"); const { port } = s.address() as AddressInfo; s.close(); await once(s, "close"); return port; };
const connect = (port: number) => new Promise<boolean>((resolve) => {
  const s = net.connect(port, "127.0.0.1");
  s.once("connect", () => { s.destroy(); resolve(true); });
  s.once("error", () => resolve(false));
});

// 1. A database container is "started" at once, but accepts connections only after it has initialized (600 ms here)
async function scenario(how: "no depends_on" | "depends_on: db" | "condition: service_healthy" | "the app retries") {
  const port = await freePort(), t0 = Date.now();
  const db = net.createServer((s) => { s.on("error", () => {}); s.end("ready\n"); });
  const init = setTimeout(() => db.listen(port, "127.0.0.1"), 600); // the container runs, the database does not yet listen
  let attempts = 0, ok = false;
  if (how === "condition: service_healthy") {
    while (!(await connect(port))) await sleep(100); // Compose runs the healthcheck (e.g. pg_isready) every interval
  } else if (how === "depends_on: db") {
    await sleep(20); // Compose only waits until the db *container* has been started
  }
  if (how === "the app retries") {
    for (let wait = 50; !ok && attempts < 10; wait *= 2) { attempts++; ok = await connect(port); if (!ok) await sleep(wait); }
  } else { attempts = 1; ok = await connect(port); } // the app connects once and exits on failure
  clearTimeout(init);
  db.close();
  return { ok, attempts, ms: Date.now() - t0 };
}
async function main() {
  console.log("api starts with                    result");
  const results: Record<string, boolean> = {};
  for (const how of ["no depends_on", "depends_on: db", "condition: service_healthy", "the app retries"] as const) {
    const r = await scenario(how);
    results[how] = r.ok;
    console.log(`  ${how.padEnd(32)} ${r.ok ? `connected after ${r.ms} ms, ${r.attempts} attempt(s)` : "ECONNREFUSED, exit 1 (restart loop)"}`);
  }
  assert.deepEqual(Object.values(results), [false, false, true, true]);

  // 2. Startup order from depends_on, in waves. A cycle is refused
  type Condition = "service_started" | "service_healthy" | "service_completed_successfully";
  const waves = (services: Record<string, Record<string, Condition>>) => {
    const done = new Set<string>(), result: string[][] = [];
    while (done.size < Object.keys(services).length) {
      const wave = Object.keys(services).filter((s) => !done.has(s) && Object.keys(services[s]).every((d) => done.has(d)));
      if (!wave.length) throw new Error(`dependency cycle between ${Object.keys(services).filter((s) => !done.has(s)).join(", ")}`);
      wave.forEach((s) => done.add(s));
      result.push(wave);
    }
    return result;
  };
  const stack = {
    db: {}, redis: {},
    migrate: { db: "service_healthy" as const }, // runs once and exits
    api: { migrate: "service_completed_successfully" as const, redis: "service_started" as const },
    worker: { migrate: "service_completed_successfully" as const },
  };
  const order = waves(stack);
  console.log(`\nstartup waves: ${order.map((w) => w.join(" + ")).join("  →  ")}`);
  assert.deepEqual(order, [["db", "redis"], ["migrate"], ["api", "worker"]]);
  assert.throws(() => waves({ api: { worker: "service_started" }, worker: { api: "service_started" } }), /cycle between api, worker/);
  console.log("api ↔ worker: refused, dependency cycle");

  // 3. Which data survives? The database file lives where its mount says (real files and SQLite)
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "compose-"));
  const dataDir = (mount: string) => mount === "none" ? path.join(root, "containers", "db", "var-lib-data") // the container's writable layer
    : mount === "named volume" ? path.join(root, "volumes", "pgdata") : path.join(root, "project", "data"); // bind mount: a folder of the host
  const up = (mount: string) => { const dir = dataDir(mount); fs.mkdirSync(dir, { recursive: true }); return new DatabaseSync(path.join(dir, "app.db")); };
  const down = (volumes: boolean) => { fs.rmSync(path.join(root, "containers"), { recursive: true, force: true }); if (volumes) fs.rmSync(path.join(root, "volumes"), { recursive: true, force: true }); };
  const rows = (db: DatabaseSync) => (db.prepare("SELECT count(*) AS n FROM t").get() as { n: number }).n;
  console.log("\nthree rows written, then                 rows left");
  const survived: number[] = [];
  for (const [mount, action] of [["none", "stop + start"], ["none", "down + up"], ["named volume", "down + up"], ["named volume", "down -v + up"], ["bind mount", "down -v + up"]] as const) {
    down(true); fs.rmSync(path.join(root, "project"), { recursive: true, force: true });
    let db = up(mount);
    db.exec("CREATE TABLE t (x); INSERT INTO t VALUES (1), (2), (3)");
    db.close();
    if (action !== "stop + start") down(action === "down -v + up"); // stop keeps the container and its layer
    db = up(mount);
    db.exec("CREATE TABLE IF NOT EXISTS t (x)");
    survived.push(rows(db));
    console.log(`  ${(mount === "none" ? "no volume" : mount).padEnd(13)} ${action.padEnd(14)}           ${rows(db)}`);
    db.close();
  }
  assert.deepEqual(survived, [3, 0, 3, 0, 3]);
  fs.rmSync(root, { recursive: true, force: true });

  // 4. Names and ports. Each project gets a network, and a service's name resolves to its container
  const networks: Record<string, string[]> = { web: ["frontend"], api: ["frontend", "backend"], db: ["backend"] };
  const ports = { db: { container: 5432, published: 5433 } }; // "5433:5432"
  const reach = (from: string, host: string, port: number) => {
    if (from === "laptop") return host === "localhost" && port === ports.db.published ? "connected" : "refused";
    if (host === "localhost") return "refused (localhost is the container itself)";
    if (!(host in networks)) return "unknown host";
    if (!networks[from].some((n) => networks[host].includes(n))) return "unknown host (no shared network)";
    return port === ports.db.container ? "connected" : "refused (published ports are for the host)";
  };
  console.log("\nfrom      to                result");
  const checks: [string, string, number][] = [["api", "db", 5432], ["api", "localhost", 5432], ["api", "db", 5433], ["web", "db", 5432], ["laptop", "localhost", 5433]];
  for (const [from, host, port] of checks) console.log(`  ${from.padEnd(8)}${`${host}:${port}`.padEnd(18)}${reach(from, host, port)}`);
  assert.deepEqual(checks.map(([f, h, p]) => reach(f, h, p).split(" ")[0]), ["connected", "refused", "refused", "unknown", "connected"]);
}
await main();

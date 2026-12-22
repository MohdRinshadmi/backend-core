/**
 * Durable execution in small: finished steps are remembered, so a workflow survives a crash at any point.
 * Then fan-out and fan-in: who notices that the last part is done?
 * Run: npx tsx 09-background-processing/08-workflows/code/durable.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

class Crash extends Error {}
class Sleeping extends Error {}
let now = 0; // seconds
let point = (_where: string) => {}; // called wherever a process could die

// ── The engine: about 30 lines ──────────────────────────────────────────
type Context = { step<T>(name: string, fn: (key: string) => T): T; sleep(name: string, seconds: number): void };
type Workflow = (ctx: Context, input: { email: string }) => string;

class Engine {
  db = new DatabaseSync(":memory:");
  constructor(private workflow: Workflow) {
    this.db.exec(`CREATE TABLE workflows (id TEXT PRIMARY KEY, input TEXT, state TEXT DEFAULT 'running', wake_at INT DEFAULT 0, result TEXT);
                  CREATE TABLE steps (workflow TEXT, position INT, name TEXT, result TEXT, PRIMARY KEY (workflow, position))`);
  }
  start(id: string, input: object) { this.db.prepare("INSERT INTO workflows (id, input) VALUES (?, ?) ON CONFLICT DO NOTHING").run(id, JSON.stringify(input)); }

  /** Runs the function from the top. Steps that are already in the table give back their old result. */
  run(id: string) {
    const w = this.db.prepare("SELECT input, state, wake_at FROM workflows WHERE id = ?").get(id) as { input: string; state: string; wake_at: number };
    if (w.state === "done" || w.wake_at > now) return;
    let position = 0;
    const step = <T>(name: string, fn: (key: string) => T): T => {
      const at = position++;
      const old = this.db.prepare("SELECT name, result FROM steps WHERE workflow = ? AND position = ?").get(id, at) as { name: string; result: string } | undefined;
      if (old && old.name !== name) throw new Error(`not deterministic: step ${at} was "${old.name}", now "${name}"`);
      if (old) return JSON.parse(old.result) as T;
      const result = fn(`${id}:${name}`);
      point(`${name} done, not saved`);
      this.db.prepare("INSERT INTO steps VALUES (?, ?, ?, ?)").run(id, at, name, JSON.stringify(result ?? null));
      point(`${name} saved`);
      return result;
    };
    const ctx: Context = {
      step,
      sleep: (name, seconds) => {
        const until = step(name, () => now + seconds); // the wake-up time is a step, so it stays the same
        if (now < until) { this.db.prepare("UPDATE workflows SET wake_at = ? WHERE id = ?").run(until, id); throw new Sleeping(); }
      },
    };
    try {
      const result = this.workflow(ctx, JSON.parse(w.input) as { email: string });
      this.db.prepare("UPDATE workflows SET state = 'done', result = ? WHERE id = ?").run(result, id);
    } catch (e) { if (!(e instanceof Sleeping)) throw e; }
  }
  state(id: string) { return (this.db.prepare("SELECT state FROM workflows WHERE id = ?").get(id) as { state: string }).state; }
}

// ── The outside world ───────────────────────────────────────────────────
class Outside {
  calls = 0;
  effects: string[] = [];
  private seen = new Set<string>();
  do(key: string, what: string) { this.calls++; if (!this.seen.has(key)) { this.seen.add(key); this.effects.push(what); } return what; }
}
const DAY = 86_400;
const onboarding = (world: Outside): Workflow => (ctx, { email }) => {
  const account = ctx.step("create account", (key) => world.do(key, `account for ${email}`));
  ctx.step("welcome mail", (key) => world.do(key, "welcome"));
  ctx.sleep("three days", 3 * DAY);
  ctx.step("tips mail", (key) => world.do(key, "tips"));
  return account;
};

// 1. Crash at every point. The restarted process continues where the table ends
console.log("onboarding: account, mail, three days of sleep, mail\n");
console.log("crash at                          calls   effects");
let repeated = 0;
for (let dieAt = 1; ; dieAt++) {
  now = 0;
  const world = new Outside(), engine = new Engine(onboarding(world));
  let n = 0, where = "";
  point = (w) => { if (++n === dieAt) { where = w; throw new Crash(w); } };
  engine.start("wf1", { email: "ada@example.com" });
  for (let i = 0; i < 6 && engine.state("wf1") !== "done"; i++) {
    try { engine.run("wf1"); } catch (e) { if (!(e instanceof Crash)) throw e; continue; } // died: started again at once
    now += DAY; // asleep: look again tomorrow
  }
  if (!where) break;
  console.log(`${where.padEnd(33)} ${String(world.calls).padStart(5)}   ${world.effects.length}`);
  assert.equal(engine.state("wf1"), "done");
  assert.deepEqual(world.effects, ["account for ada@example.com", "welcome", "tips"]);
  assert.equal(now, 3 * DAY + DAY); // a crash does not make the sleep longer
  if (world.calls > 3) repeated++;
}
point = () => {};
assert.equal(repeated, 3); // "done, not saved": the call goes out twice, and the key makes it harmless
console.log("a step can be called twice, but each has one effect, thanks to its key");

// 2. Workflow code must be deterministic
{
  now = 0;
  let version = 1;
  const engine = new Engine((ctx) => {
    if (version === 2) ctx.step("check fraud", () => true); // inserted by a deploy, while workflows are asleep
    ctx.step("charge", () => "ok");
    ctx.sleep("wait", DAY);
    return "end";
  });
  engine.start("wf2", {});
  engine.run("wf2");
  version = 2;
  now = DAY;
  assert.throws(() => engine.run("wf2"), /not deterministic/);
  console.log('\nnew step in front of an old one, while a workflow sleeps: refused with "not deterministic"');
}

// 3. Fan-out and fan-in: 3 thumbnails in parallel, then one zip file
{
  const start = () => {
    const db = new DatabaseSync(":memory:");
    db.exec(`CREATE TABLE parts (album INT, part INT, done INT DEFAULT 0, PRIMARY KEY (album, part)); CREATE TABLE counter (album INT, n INT);
      INSERT INTO parts (album, part) VALUES (1, 1), (1, 2), (1, 3); INSERT INTO counter VALUES (1, 0);
      CREATE TABLE zips (album INT PRIMARY KEY)`);
    return { db, open: () => (db.prepare("SELECT count(*) AS n FROM parts WHERE done = 0").get() as { n: number }).n, zips: () => (db.prepare("SELECT count(*) AS n FROM zips").get() as { n: number }).n };
  };
  const deliveries = [1, 2, 2, 3]; // part 2 arrives twice, as queues do

  const counting = start();
  let zipTooEarly = false;
  for (const _part of deliveries) {
    const { n } = counting.db.prepare("UPDATE counter SET n = n + 1 RETURNING n").get() as { n: number };
    counting.db.prepare("UPDATE parts SET done = 1 WHERE part = ?").run(_part);
    if (n === 3) zipTooEarly = counting.open() > 0;
  }
  const marking = start();
  let created = 0;
  for (const part of deliveries) {
    marking.db.exec("BEGIN IMMEDIATE"); // in Postgres: lock the row of the album first
    marking.db.prepare("UPDATE parts SET done = 1 WHERE part = ?").run(part);
    if (marking.open() === 0) created += Number(marking.db.prepare("INSERT INTO zips VALUES (1) ON CONFLICT DO NOTHING").run().changes);
    marking.db.exec("COMMIT");
  }
  console.log(`\nfan-in with a counter: zip with a part missing: ${zipTooEarly}   with marked parts: ${created} complete zip`);
  assert.equal(zipTooEarly, true);
  assert.deepEqual([created, marking.zips()], [1, 1]);
}

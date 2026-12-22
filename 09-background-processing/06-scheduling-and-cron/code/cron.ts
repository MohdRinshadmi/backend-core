/**
 * Cron by hand: expressions, time zones, the two strange nights of the year, missed runs and two schedulers.
 * Run: npx tsx 09-background-processing/06-scheduling-and-cron/code/cron.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

// ── "minute hour day-of-month month day-of-week", with *, lists, ranges and steps ──
const LIMITS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]] as const;
type Cron = { fields: Set<number>[]; anyDay: boolean };
function parse(expression: string): Cron {
  const texts = expression.trim().split(/\s+/);
  if (texts.length !== 5) throw new Error(`five fields expected: ${expression}`);
  const fields = texts.map((text, i) => {
    const [low, high] = LIMITS[i], values = new Set<number>();
    for (const part of text.split(",")) {
      const m = /^(\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part);
      if (!m) throw new Error(`not understood: ${part}`);
      const from = m[1] === "*" ? low : Number(m[2]);
      const to = m[1] === "*" || (m[4] && !m[3]) ? high : Number(m[3] ?? m[2]);
      const stepBy = Number(m[4] ?? 1);
      if (from < low || to > high || from > to || stepBy < 1) throw new Error(`out of range: ${part}`);
      for (let v = from; v <= to; v += stepBy) values.add(v);
    }
    return values;
  });
  // if both day fields are restricted, cron fires when EITHER fits
  return { fields, anyDay: !texts[2].startsWith("*") && !texts[4].startsWith("*") };
}

const formats = new Map<string, Intl.DateTimeFormat>();
/** What does a clock on the wall in this time zone show? */
function wall(t: number, zone: string) {
  let f = formats.get(zone);
  if (!f) formats.set(zone, (f = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })));
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return { minute: p.minute, hour: p.hour, day: p.day, month: p.month, weekday: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() };
}
function matches(c: Cron, t: number, zone: string) {
  const w = wall(t, zone), [minute, hour, day, month, weekday] = c.fields;
  if (!minute.has(w.minute) || !hour.has(w.hour) || !month.has(w.month)) return false;
  return c.anyDay ? day.has(w.day) || weekday.has(w.weekday) : day.has(w.day) && weekday.has(w.weekday);
}
/** Every planned time in [from, to). Minute by minute: slow, but easy to trust. */
function planned(expression: string, from: string, to: string, zone = "UTC") {
  const c = parse(expression), out: string[] = [];
  for (let t = Date.parse(from); t < Date.parse(to); t += 60_000) if (matches(c, t, zone)) out.push(new Date(t).toISOString().slice(0, 16) + "Z");
  return out;
}

// 1. Two traps in the notation
const every40 = planned("*/40 * * * *", "2027-01-01T00:00Z", "2027-01-01T02:00Z").map((t) => t.slice(11, 16));
console.log(`*/40 * * * *   ${every40.join(", ")}   ← pauses of 40 and 20 minutes`);
assert.deepEqual(every40, ["00:00", "00:40", "01:00", "01:40"]);
const friday13 = planned("0 0 13 * 5", "2027-01-01T00:00Z", "2027-02-01T00:00Z").map((t) => Number(t.slice(8, 10)));
console.log(`0 0 13 * 5     January ${friday13.join(", ")}   ← every Friday AND every 13th`);
assert.deepEqual(friday13, [1, 8, 13, 15, 22, 29]);
for (const wrong of ["* * * *", "61 * * * *", "*/0 * * * *", "abc * * * *"]) assert.throws(() => parse(wrong));

// 2. Daylight saving time in Berlin
const ZONE = "Europe/Berlin";
const days = [["normal day", "2027-01-10T23:00Z", "2027-01-11T23:00Z"], ["clocks forward", "2027-03-27T23:00Z", "2027-03-28T22:00Z"], ["clocks back", "2027-10-30T22:00Z", "2027-10-31T23:00Z"]] as const;
console.log("\n30 2 * * * in Berlin");
const runs = days.map(([name, from, to]) => {
  const r = planned("30 2 * * *", from, to, ZONE);
  console.log(`  ${name.padEnd(15)} ${r.length} run${r.length === 1 ? " " : "s"}  ${r.map((t) => t.slice(11)).join(", ")}`);
  return r.length;
});
assert.deepEqual(runs, [1, 0, 2]);
for (const [, from, to] of days) assert.equal(planned("30 4 * * *", from, to, ZONE).length, 1); // 04:30 exists exactly once, every day
assert.notEqual(planned("0 9 * * *", "2027-01-11T00:00Z", "2027-01-12T00:00Z", ZONE)[0].slice(11), planned("0 9 * * *", "2027-07-11T00:00Z", "2027-07-12T00:00Z", ZONE)[0].slice(11));
console.log("  04:30 exists exactly once on all three days");

// 3. The scheduler only creates jobs. A unique key makes a second scheduler harmless
class Scheduler {
  constructor(private db: DatabaseSync, private last: string) {}
  /** Looks at everything since the last look, so a restart loses nothing. */
  tick(name: string, expression: string, until: string, missed: "all" | "latest") {
    let due = planned(expression, this.last, until);
    if (missed === "latest") due = due.slice(-1);
    let added = 0;
    for (const t of due) added += Number(this.db.prepare("INSERT INTO jobs (name, planned_at) VALUES (?, ?) ON CONFLICT DO NOTHING").run(name, t).changes);
    this.last = until;
    return added;
  }
}
const open = () => { const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE jobs (name TEXT, planned_at TEXT, PRIMARY KEY (name, planned_at))"); return db; };
{
  const db = open();
  const [a, b] = [new Scheduler(db, "2027-01-01T00:00Z"), new Scheduler(db, "2027-01-01T00:00Z")];
  const added = [a, b].map((s) => s.tick("report", "0 * * * *", "2027-01-01T06:00Z", "all"));
  console.log(`\ntwo schedulers, 6 planned runs: they add ${added.join(" and ")} jobs`);
  assert.deepEqual(added, [6, 0]);
}

// 4. The scheduler was down from 01:00 to 07:00
for (const [missed, expected] of [["all", 6], ["latest", 1]] as const) {
  const added = new Scheduler(open(), "2027-01-01T01:00Z").tick("report", "0 * * * *", "2027-01-01T07:00Z", missed);
  console.log(`after 6 hours of downtime, catch up "${missed}": ${added} job${added > 1 ? "s" : ""}`);
  assert.equal(added, expected);
}

// 5. A run that takes longer than the interval
{
  const overlap = (skip: boolean) => {
    const ends: number[] = [];
    let most = 0;
    for (let minute = 0; minute < 60; minute += 5) {
      const running = ends.filter((e) => e > minute).length;
      if (skip && running) continue;
      ends.push(minute + 12); // every 5 minutes, and each run takes 12
      most = Math.max(most, running + 1);
    }
    return { most, runs: ends.length };
  };
  const [allow, skip] = [overlap(false), overlap(true)];
  console.log(`\nevery 5 min, takes 12 min:   ${allow.runs} runs, up to ${allow.most} at once   with "skip if running": ${skip.runs} runs, ${skip.most} at once`);
  assert.deepEqual([allow, skip], [{ most: 3, runs: 12 }, { most: 1, runs: 4 }]);
}

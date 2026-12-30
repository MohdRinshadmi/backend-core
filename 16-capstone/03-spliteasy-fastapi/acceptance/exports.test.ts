/** Milestone M7: a large file, made in the background, that survives a crash. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { before, describe, it } from "node:test";
import { api, env, expectProblem, expectStatus, requireService, scrapeMetrics, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import {
  accept, addExpense, balancesOf, downloadUrl, equally, expectFields, exportGroup, exportReady, exportState, invite, login, newGroup, newUser, parseCsv, settle,
  type Export, type Group, type Session,
} from "./helpers.ts";

before(() => requireService());
const HEADER = "entry_id,created_at,type,description,user_id,display_name,amount,currency";

async function download(who: Session, e: Export): Promise<string[][]> {
  const res = await api.get(downloadUrl(await exportReady(who, e)));
  expectStatus(res, 200);
  const [header, ...rows] = parseCsv(res.text);
  assert.equal(header!.join(","), HEADER);
  return rows;
}

describe("an export", () => {
  it("is a job with a status, and ends in a file", async () => {
    const { id, people } = await newGroup(3);
    const [alex, ben] = people as [Session, Session, Session];
    await addExpense(alex, id, 10_000, equally(...people));
    await settle(ben, alex, id, 3333, "cash");
    const res = await api.post<Export>(`/groups/${id}/exports`, { token: ben.token });
    expectStatus(res, 202);
    expectFields(res.body, "id group_id status rows_done rows_total download_url download_expires_at created_at finished_at");
    assert.ok(res.headers.get("location")?.endsWith(`/groups/${id}/exports/${res.body.id}`));
    const ready = await exportReady(ben, res.body);
    assert.deepEqual([ready.rows_done, ready.rows_total], [5, 5]);
    assert.ok(ready.finished_at && ready.download_expires_at);
    const file = await api.get(downloadUrl(ready));
    expectStatus(file, 200);
    assert.match(file.headers.get("content-type") ?? "", /^text\/csv/);
    assert.match(file.headers.get("content-disposition") ?? "", /^attachment;.*filename/);
    assert.match(file.headers.get("cache-control") ?? "", /no-store/);
    const rows = parseCsv(file.text).slice(1);
    assert.deepEqual(rows.map((r) => [r[2], r[6], r[7]]).sort(), [["expense", "-33.33", "EUR"], ["expense", "-33.33", "EUR"], ["expense", "66.66", "EUR"], ["settlement", "-33.33", "EUR"], ["settlement", "33.33", "EUR"]].sort());
    const balances = await balancesOf(alex, id);
    for (const p of people) {
      const sum = rows.filter((r) => r[4] === p.user.id).reduce((n, r) => n + Math.round(Number(r[6]) * 100), 0);
      assert.equal(sum, balances.of(p), "the file and the balances disagree");
    }
  });

  it("respects currencies without decimal places, or with three", async () => {
    for (const [currency, amount, text] of [["JPY", 1500, "1500"], ["KWD", 1500, "1.500"]] as const) {
      const { id, people } = await newGroup(2, currency);
      await addExpense(people[0]!, id, amount, equally(people[1]!), { amount: { amount_minor: amount, currency } });
      const rows = await download(people[0]!, await exportGroup(people[0]!, id));
      assert.deepEqual(rows.map((r) => r[6]).sort(), [`-${text}`, text].sort());
    }
  });

  it("cannot attack a spreadsheet, and survives every character", async () => {
    const { id, people: [owner] } = await newGroup(1);
    const guest = await newUser("=HYPERLINK(\"http://evil.example\",\"click\")");
    expectStatus(await accept(guest, await invite(owner!, id)), 200);
    const texts = ["=1+1", "+49 30 1234", "-5 discount", "@home", "\tindented", 'a "quoted", text', "two\r\nlines", "Käse 🧀"];
    for (const description of texts) await addExpense(owner!, id, 200, equally(guest), { description });
    const rows = await download(owner!, await exportGroup(owner!, id));
    const safe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
    assert.deepEqual([...new Set(rows.map((r) => r[3]))], texts.map(safe));
    for (const r of rows.filter((x) => x[4] === guest.user.id)) {
      assert.equal(r[5], safe(guest.user.display_name));
      assert.equal(r[6], "-2.00", "amounts are numbers and get no quote sign in front");
    }
  });
});

describe("the download link", () => {
  it("works without a login, but not when it is changed", async () => {
    const { id, people: [alex] } = await newGroup(1);
    const [one, two] = [await exportGroup(alex!, id), await exportGroup(alex!, id)];
    await exportReady(alex!, two);
    const url = downloadUrl(await exportReady(alex!, one));
    expectStatus(await api.get(url), 200);
    const later = new URL(url);
    later.searchParams.set("expires", String(Number(later.searchParams.get("expires")) + 3600));
    const forged = new URL(url);
    forged.searchParams.set("signature", "0".repeat(64));
    for (const bad of [later.href, forged.href, url.replace(one.id, two.id), url.split("?")[0]!]) {
      const res = await api.get(bad);
      if (bad.includes("?")) expectProblem(res, 403, "invalid_link");
      else expectStatus(res, 403, 422);
    }
  });

  it("expires, and the status gives a new one", async (t) => {
    const { id, people: [alex] } = await newGroup(1);
    const job = await exportGroup(alex!, id);
    const ready = await exportReady(alex!, job);
    const left = Date.parse(ready.download_expires_at!) - Date.now();
    if (left > 30_000) return t.skip("the link lives too long to wait for. Start the service with EXPORT_URL_TTL_SECONDS=5");
    await sleep(left + 1500);
    expectProblem(await api.get(downloadUrl(ready)), 403, "invalid_link");
    expectStatus(await api.get(downloadUrl(await exportState(alex!, job))), 200);
  });

  it("is not for other groups", async () => {
    const { id, people: [alex] } = await newGroup(1);
    const other = await newGroup(1);
    const job = await exportGroup(alex!, id);
    expectProblem(await api.get(`/groups/${other.id}/exports/${job.id}`, { token: other.people[0]!.token }), 404, "not_found");
  });
});

describe("a large export (100,000 entries)", () => {
  /** The seed script creates this account. It owns exactly one group, and this group has 100,000 journal entries. */
  async function bigGroup(): Promise<{ who: Session; id: string }> {
    const who = await login(env("SEED_EMAIL", "seed@spliteasy.test"), env("SEED_PASSWORD", "seed-password-for-tests"));
    const groups = (await api.get<{ data: Group[] }>("/groups", { token: who.token })).body.data;
    assert.equal(groups.length, 1);
    return { who, id: groups[0]!.id };
  }
  function checkRows(rows: string[][], total: number | null): void {
    assert.equal(rows.length, total);
    const sums = new Map<string, number>();
    const seen = new Set<string>();
    for (const r of rows) {
      const key = `${r[0]} ${r[4]}`;
      assert.ok(!seen.has(key), `line ${key} appears twice`);
      seen.add(key);
      sums.set(r[0]!, (sums.get(r[0]!) ?? 0) + Math.round(Number(r[6]) * 100));
    }
    assert.ok(sums.size >= 100_000, `only ${sums.size} entries`);
    for (const [entry, sum] of sums) assert.equal(sum, 0, `entry ${entry} is not complete`);
  }

  it("shows progress and needs little memory", async (t) => {
    if (process.env.SEEDED !== "true") return t.skip("SEEDED=true is not set. Load the seed data first");
    const { who, id } = await bigGroup();
    const job = await exportGroup(who, id);
    const progress: number[] = [];
    const started = Date.now();
    const ready = await waitFor(async () => { const now = await exportState(who, job); progress.push(now.rows_done); return now.status === "ready" ? now : false; }, { timeoutMs: 120_000, intervalMs: 200, what: "the large export" });
    t.diagnostic(`ready after ${((Date.now() - started) / 1000).toFixed(1)} s`);
    assert.deepEqual(progress, [...progress].sort((a, b) => a - b), "progress went backwards");
    assert.ok(new Set(progress).size > 2, "there was no progress between the start and the end");
    const res = await api.get(downloadUrl(await exportState(who, ready)), { timeoutMs: 60_000 });
    expectStatus(res, 200);
    checkRows(parseCsv(res.text).slice(1), ready.rows_total);
    const memory = (await scrapeMetrics()).filter((s) => s.name === "process_resident_memory_bytes").map((s) => s.value / 1024 / 1024);
    if (memory.length === 0) return t.diagnostic("process_resident_memory_bytes is not exported here. Look at docker stats");
    assert.ok(Math.max(...memory) < 256, `the API uses ${Math.max(...memory).toFixed(0)} MB. Is the file read into memory?`);
  });

  it("continues where it was when the worker is killed", async (t) => {
    const cmd = process.env.WORKER_KILL_CMD;
    if (process.env.SEEDED !== "true" || !cmd) return t.skip("SEEDED=true and WORKER_KILL_CMD are needed. The command kills the worker and starts it again");
    const { who, id } = await bigGroup();
    const job = await exportGroup(who, id);
    const killedAt = await waitFor(async () => { const now = await exportState(who, job); return now.status === "running" && now.rows_done > 0 ? now.rows_done : false; }, { timeoutMs: 60_000, intervalMs: 20, what: "the first progress" });
    await new Promise<void>((resolve, reject) => { exec(cmd, { timeout: 60_000 }, (e) => (e ? reject(e) : resolve())); });
    const atRestart = await exportState(who, job);
    assert.notEqual(atRestart.status, "ready", "the export was finished before the worker died. Use more data or a slower batch");
    assert.ok(atRestart.rows_done >= killedAt, "the export started from the beginning");
    const ready = await exportReady(who, job, 180_000);
    const res = await api.get(downloadUrl(ready), { timeoutMs: 60_000 });
    checkRows(parseCsv(res.text).slice(1), ready.rows_total);
  });
});

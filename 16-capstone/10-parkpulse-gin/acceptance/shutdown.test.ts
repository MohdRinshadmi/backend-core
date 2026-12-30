/** Milestone M8: a deployment that nobody notices, and an image with nothing in it. Some tests stop your service, so run this file on its own. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, requireService, sleep, waitFor, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { ago, command, newPlace, occupancy, ok, reading, runCommand, SHUTDOWN_DELAY_MS, type BatchResult, type Reading } from "./helpers.ts";

before(() => requireService());
const tryGet = async (path: string, timeoutMs = 2_000): Promise<ApiResponse | null> => { try { return await api.get(path, { timeoutMs, headers: { connection: "close" } }); } catch { return null; } };

describe("the build", () => {
  it("knows its commit", async () => {
    const { version, revision } = ok(await api.get<{ version: string; revision: string }>("/version"));
    assert.match(revision, /^([0-9a-f]{40}|[0-9a-f]{64})$/, "the full commit, from the build information that Go writes into the program");
    assert.match(version, /^v?\d+\.\d+\.\d+/, "a semantic version");
  });

  it("is small, and does not run as root", async (t) => {
    const image = process.env.IMAGE?.trim();
    if (!image) return t.skip("IMAGE is not set");
    assert.match(image, /^[\w./:@-]+$/, "IMAGE must be the name of an image");
    const [info] = JSON.parse(await runCommand(`docker image inspect ${image}`)) as [{ Size: number; Config: { User?: string; Env?: string[] } }];
    assert.ok(info.Size < 30 * 1024 * 1024, `the image has ${(info.Size / 1024 / 1024).toFixed(1)} MB, the limit is 30 MB`);
    const user = (info.Config.User ?? "").split(":")[0]!;
    assert.ok(user !== "" && user !== "0" && user !== "root", `the image runs as "${user || "root"}"`);
    assert.ok(!(info.Config.Env ?? []).some((e) => /SECRET|PASSWORD|DATABASE_URL|KEY/i.test(e)), "a secret is built into the image");
  });
});

describe("a deployment", () => {
  it("loses no reading that was confirmed, and lets nobody hang", async (t) => {
    const [stop, start] = [command("API_STOP_CMD"), command("API_START_CMD")];
    if (!stop || !start) return t.skip("API_STOP_CMD and API_START_CMD are not set");
    const place = await newPlace(20);
    const { version } = await occupancy(place.garage.id);
    const confirmed: Reading[][] = [];
    const unclear: Reading[][] = [];
    let running = true;
    const at = Date.now() - 600_000;
    const senders = Array.from({ length: 4 }, async (_, g) => {
      for (let n = 0; running; n++) {
        const readings = place.spots.map((s) => reading(s, false, new Date(at + g * 60_000 + n).toISOString()));
        let res: ApiResponse<BatchResult> | null = null;
        try { res = await place.gateway.send(readings, 5_000); } catch { /* the connection was refused or cut */ }
        if (res?.status === 200) confirmed.push(readings); else unclear.push(readings);
        assert.ok(res === null || [200, 429, 503].includes(res.status), `got ${res?.status} during the shutdown`);
        await sleep(res?.status === 200 ? 5 : 100);
      }
    });
    const seen: number[] = [];
    const probe = (async () => { while (running) { const r = await tryGet("/readyz"); if (r) seen.push(r.status); await sleep(50); } })();
    // These clients wait for a change that will not come. They must not hold up the shutdown.
    const waiting = Array.from({ length: 10 }, () => tryGet(`/garages/${place.garage.id}/occupancy?after=${encodeURIComponent(version)}&wait_seconds=25`, 28_000));
    await sleep(1_000);

    const began = performance.now();
    try {
      await runCommand(stop);
      const took = performance.now() - began;
      running = false;
      await Promise.all([...senders, probe]);
      const answers = await Promise.all(waiting);
      assert.ok(took < 10_000 + SHUTDOWN_DELAY_MS, `stopping took ${Math.round(took)} ms. Who was still waiting?`);
      assert.ok(answers.every((r) => r !== null && [200, 503].includes(r.status)), `waiting clients need an answer, and not a broken connection: ${answers.map((r) => r?.status ?? "broken")}`);
      assert.ok(seen.includes(200) && seen.includes(503), "/readyz must say 503 for SHUTDOWN_DELAY_MS, while the service still answers");
    } finally {
      running = false;
      await runCommand(start);
    }
    await waitFor(async () => (await tryGet("/readyz"))?.status === 200, { timeoutMs: 60_000, intervalMs: 100, what: "the service to come back" });
    assert.ok(confirmed.length > 10, `only ${confirmed.length} batches were confirmed before the stop`);
    for (const readings of confirmed) assert.equal(ok(await place.gateway.send(readings)).duplicates, 20, "a confirmed reading was lost");
    for (const readings of unclear) { const r = ok(await place.gateway.send(readings)); assert.ok([0, 20].includes(r.stored), "half of a batch was saved"); }
  });

  it("is ready only when it really is", async (t) => {
    const [stop, start] = [command("API_STOP_CMD"), command("API_START_CMD")];
    if (!stop || !start) return t.skip("API_STOP_CMD and API_START_CMD are not set");
    const place = await newPlace(10);
    await place.gateway.store(place.spots.slice(0, 4).map((s) => reading(s, true, ago(0))));
    await waitFor(async () => (await occupancy(place.garage.id)).occupied === 4, { timeoutMs: 2_500, what: "4 occupied spots" });
    await runCommand(stop);
    const back = runCommand(start);
    const states: (number | null)[] = [];
    try {
      // The very first answer after "ready" must be right and quick: no empty numbers, no cold connections.
      await waitFor(async () => { const r = await tryGet("/readyz", 500); states.push(r?.status ?? null); return r?.status === 200; }, { timeoutMs: 60_000, intervalMs: 20, what: "the service to come back" });
      const first = await Promise.all(Array.from({ length: 20 }, () => api.get(`/garages/${place.garage.id}`)));
      for (const res of first) { assert.equal(ok(res).occupancy.total, 10); assert.equal(res.body.occupancy.free + res.body.occupancy.occupied + res.body.occupancy.unknown, 10); }
      assert.ok(first.some((r) => r.body.occupancy.occupied === 4 || r.body.occupancy.unknown === 10), "the numbers were not loaded yet");
      assert.ok(Math.max(...first.map((r) => r.ms)) < 500, `a first request took ${Math.round(Math.max(...first.map((r) => r.ms)))} ms`);
    } finally { await back; }
    assert.ok(states.every((s) => s === null || s === 200 || s === 503), `unexpected answers: ${[...new Set(states)]}`);
  });
});

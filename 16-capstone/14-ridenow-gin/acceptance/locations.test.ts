/** Milestone M2: thousands of phones say where they are, and some of them behave badly. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import net from "node:net";
import { after, before, describe, it } from "node:test";
import { api, config, connectWs, expectProblem, expectWsRejected, nowSec, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { Car, from, hangUp, HEARTBEAT_MS, locate, LOCATION_TTL_MS, metres, newCity, newToken, ok, operator, percentile, Rider, sleep, type Position } from "./helpers.ts";

before(() => requireService());
after(hangUp);
const near = (a: Position, b: Position, limit = 15) => assert.ok(metres(a, b) < limit, `${JSON.stringify(a)} is ${Math.round(metres(a, b))} m away from ${JSON.stringify(b)}`);

describe("a ticket", () => {
  it("opens the door once, on any pod", async () => {
    const rider = new Rider();
    const path = await rider.streamPath();
    const ws = await connectWs(path);
    const hello = await ws.next((m) => m.type === "welcome");
    assert.deepEqual(Object.keys(hello).sort(), ["connection_id", "heartbeat_seconds", "instance", "type"]);
    for (let i = 0; i < 5; i++) await expectWsRejected(path);
    await ws.close();
    await expectWsRejected("/stream?ticket=made-up");
    await expectWsRejected(`/stream?ticket=${encodeURIComponent(rider.token)}`);
    expectProblem(await api.post("/stream/tickets"), 401, "unauthenticated");
  });

  it("ends after 30 seconds", { timeout: 60_000 }, async () => {
    const path = await new Rider().streamPath();
    await sleep(31_000);
    await expectWsRejected(path);
  });

  it("does not live longer than the token that has bought it", async () => {
    const rider = new Rider();
    const ws = await rider.connect(newToken(rider.id, { role: "rider", exp: nowSec() + 4 }));
    const started = Date.now();
    assert.equal((await ws.closed).code, 4401);
    assert.ok(Date.now() - started < 8_000);
  });
});

describe("a driver who moves", () => {
  it("is on the map within a second, and is there only once", async (t) => {
    const [city, rider] = [newCity(), new Rider()];
    const car = await new Car().start(city);
    const times: number[] = [];
    for (let i = 1; i <= 10; i++) {
      const [place, since] = [from(city, i * 150, i * 100), performance.now()];
      await car.moveTo(place);
      await waitFor(async () => metres((await locate(car.id)).position, place) < 15, { timeoutMs: 3_000, intervalMs: 30, what: "the new position" });
      times.push(performance.now() - since);
    }
    t.diagnostic(`p95 from phone to map: ${Math.round(percentile(times, 95))} ms`);
    const seen = await rider.nearby(car.position);
    assert.equal(seen.data.length, 1);
    assert.equal(seen.complete, true);
  });

  it("can send faster than we save. Only the newest position counts", async () => {
    const city = newCity();
    const car = await new Car().start(city);
    for (let i = 1; i <= 300; i++) { car.position = from(city, i * 5, 0); car.report(); }
    const last = car.seq;
    await car.ws!.next((m) => m.type === "ack" && m.seq >= last);
    near((await locate(car.id)).position, from(city, 1500, 0));
    const acks = car.ws!.messages.filter((m) => m.type === "ack");
    assert.ok(acks.length < 100, `${acks.length} acks for 300 messages. One can stand for many`);
  });

  it("cannot go back in time, and cannot speak for others", async () => {
    const city = newCity();
    const [car, other] = [await new Car().start(city), await new Car().start(from(city, 1000, 0))];
    const say = (more: object) => car.ws!.send({ type: "position", seq: ++car.seq, position: from(city, 0, 3000), recorded_at: new Date().toISOString(), ...more });
    say({ recorded_at: new Date(Date.now() - 10_000).toISOString() });
    say({ recorded_at: new Date(Date.now() - 60_000).toISOString() });
    assert.equal((await car.ws!.next((m) => m.type === "error")).code, "position_too_old");
    say({ driver_id: other.id, position: city });
    await sleep(1_500);
    near((await locate(car.id)).position, city);
    near((await locate(other.id)).position, other.position);
  });

  it("disappears when the phone is silent", async () => {
    const [city, rider] = [newCity(), new Rider()];
    const car = await new Car().start(city);
    assert.equal((await rider.nearby(city)).data.length, 1);
    car.hangUp();
    await waitFor(async () => (await rider.nearby(city)).data.length === 0, { timeoutMs: LOCATION_TTL_MS + 3_000, intervalMs: 200, what: "the car to leave the map" });
    expectProblem(await operator.get(`/drivers/${car.id}`), 404, "not_found");
  });

  it("has one connection. The newest one wins", async () => {
    const car = await new Car().start(newCity());
    const old = car.ws!;
    await car.connect();
    assert.equal((await old.closed).code, 4409);
    car.report();
    await car.ws!.next((m) => m.type === "ack");
  });
});

/** A client without a WebSocket library. It reads, and never answers a ping. */
async function silentClient(path: string): Promise<{ opcodes: number[]; ended: () => boolean }> {
  const url = new URL(config.baseUrl);
  const socket = net.connect(Number(url.port || 80), url.hostname);
  const opcodes: number[] = [];
  let [buffer, upgraded, ended] = [Buffer.alloc(0), false, false];
  socket.on("error", () => { /* "close" follows */ });
  socket.on("close", () => { ended = true; });
  socket.on("data", (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (!upgraded) {
      const end = buffer.indexOf("\r\n\r\n");
      if (end < 0) return;
      assert.match(buffer.subarray(0, end).toString("latin1"), /^HTTP\/1\.1 101/);
      [buffer, upgraded] = [buffer.subarray(end + 4), true];
    }
    while (buffer.length >= 2) { // frames from a server are never masked, and these are short
      const long = (buffer[1]! & 0x7f) === 126;
      if (long && buffer.length < 4) return;
      const size = long ? 4 + buffer.readUInt16BE(2) : 2 + (buffer[1]! & 0x7f);
      if (buffer.length < size) return;
      opcodes.push(buffer[0]! & 0x0f);
      buffer = buffer.subarray(size);
    }
  });
  socket.write(`GET ${path} HTTP/1.1\r\nHost: ${url.host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${randomBytes(16).toString("base64")}\r\n\r\n`);
  await waitFor(() => upgraded, { timeoutMs: 5_000, intervalMs: 20, what: "the upgrade" });
  return { opcodes, ended: () => ended };
}

describe("a client that behaves badly", () => {
  it("hears about its mistakes, and stays", async () => {
    const car = await new Car().start(newCity());
    const now = new Date().toISOString();
    for (const message of ["not json", "null", "[]", { type: "dance" }, { type: "position" }, { type: "position", seq: 9_999, position: { lat: 100, lng: 0 }, recorded_at: now }, { type: "position", seq: 9_999, position: { lat: 1, lng: 1 }, recorded_at: "soon" }]) {
      car.ws!.send(message);
      assert.equal((await car.ws!.next((m) => m.type === "error")).code, "invalid_message", JSON.stringify(message));
    }
    const rider = new Rider();
    const ws = await rider.connect();
    ws.send({ type: "position", seq: 1, position: car.position, recorded_at: now });
    assert.equal((await ws.next((m) => m.type === "error")).code, "forbidden", "riders have no position");
    car.ws!.send({ type: "position", note: "x".repeat(5_000) });
    assert.equal((await car.ws!.closed).code, 1009);
  });

  it("is cut off if it does not answer a ping", async () => {
    const quiet = await silentClient(await new Rider().streamPath());
    const healthy = await new Car().start(newCity());
    await waitFor(quiet.ended, { timeoutMs: HEARTBEAT_MS * 4 + 3_000, intervalMs: 50, what: "the end of a connection without answers" });
    assert.ok(quiet.opcodes.includes(0x9), "no ping arrived");
    await healthy.moveTo(newCity());
    assert.equal(healthy.closes.length, 0);
  });
});

describe("many connections", () => {
  it("are shared by all pods", async () => {
    const riders = Array.from({ length: 40 }, () => new Rider());
    await Promise.all(riders.map((r) => r.connect()));
    const counts = new Map<string, number>();
    for (const r of riders) { const { instance } = r.ws!.messages.find((m) => m.type === "welcome"); counts.set(instance, (counts.get(instance) ?? 0) + 1); }
    assert.ok(counts.size >= 2, "all connections are at one pod");
    assert.ok(Math.max(...counts.values()) <= 30, `not balanced: ${JSON.stringify([...counts])}`);
    assert.ok(ok(await riders[0]!.get("/rides")));
  });
});

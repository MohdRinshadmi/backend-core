/** Riders, drivers with a phone that moves, and the topic of RideNow. Every test has a city of its own, so tests do not disturb each other. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { createPrivateKey, randomUUID, sign } from "node:crypto";
import { promisify } from "node:util";
import { api, connectWs, env, expectStatus, nowSec, request, sleep, uniq, waitFor, type ApiResponse, type RequestOptions, type WsClient, type WsClosed } from "../../tools/acceptance-kit.ts";

export interface Position { lat: number; lng: number }
export interface Money { amount_minor: number; currency: "EUR" }
export type VehicleClass = "standard" | "large";
export interface Vehicle { plate: string; model: string; class: VehicleClass }
export interface Driver { id: string; display_name: string; vehicle: Vehicle }
export interface NearbyDriver { position: Position; distance_m: number; vehicle_class: VehicleClass }
export interface Nearby { data: NearbyDriver[]; complete: boolean; as_of: string }
export interface Quote { id: string; pickup: Position; destination: Position; vehicle_class: VehicleClass; distance_m: number; duration_seconds: number; surge_multiplier: number; price: Money; expires_at: string }
export interface Ride { id: string; status: "searching" | "matched" | "arrived" | "in_progress" | "completed" | "cancelled" | "no_driver"; version: number; pickup: Position; destination: Position; vehicle_class: VehicleClass; price: Money; driver: Driver | null; cancelled_by: "rider" | null; created_at: string; updated_at: string }
export interface Offer { id: string; ride_id: string; status: "open" | "accepted" | "refused" | "expired" | "cancelled"; pickup: Position; destination: Position; distance_m: number; price: Money; expires_at: string }
export interface Receipt { id: string; ride_id: string; type: "ride" | "cancellation_fee"; amount: Money; created_at: string }
export interface DriverLocation { driver_id: string; position: Position; cell: string; shard: string; recorded_at: string; received_at: string; available: boolean }
export interface Shards { ring_version: number; shards: { name: string; status: "up" | "down"; drivers: number }[] }
export interface DeadLetter { id: string; topic: string; partition: number; offset: number; consumer: string; error: string; died_at: string }

export const RIDE_FIELDS = "id status version pickup destination vehicle_class price driver cancelled_by created_at updated_at";
export const OFFER_FIELDS = "id ride_id status pickup destination distance_m price expires_at";
export const QUOTE_FIELDS = "id pickup destination vehicle_class distance_m duration_seconds surge_multiplier price expires_at";
/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }
/** Status and code, for example "409 offer_closed". */
export const answer = (res: ApiResponse<any>): string => (res.status < 400 ? String(res.status) : `${res.status} ${res.body?.code ?? "without a code"}`);
export const OFFER_MS = Number(env("OFFER_SECONDS", "3")) * 1000;
export const SEARCH_MS = Number(env("SEARCH_SECONDS", "12")) * 1000;
export const LOCATION_TTL_MS = Number(env("LOCATION_TTL_SECONDS", "5")) * 1000;
export const HEARTBEAT_MS = Number(env("HEARTBEAT_SECONDS", "1")) * 1000;

// ---------- places ----------

const EARTH_M = 6_371_000, rad = Math.PI / 180;
/** Great-circle distance. */
export function metres(a: Position, b: Position): number {
  const s = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(s));
}
/** A place somewhere in the world, far away from all other tests. */
export const newCity = (): Position => ({ lat: Math.random() * 110 - 55, lng: Math.random() * 340 - 170 });
/** So many metres to the east and to the north. */
export const from = (p: Position, east: number, north: number): Position => ({ lat: p.lat + north / EARTH_M / rad, lng: p.lng + east / EARTH_M / rad / Math.cos(p.lat * rad) });

// ---------- people ----------

/** Everybody can read this key. Its public half belongs into AUTH_JWKS of your *test* cluster, and nowhere else. */
const TEST_KEY = createPrivateKey({ format: "jwk", key: {"kty":"EC","x":"FY2W0pa9OUUwF1_lrJPZUJZbemaSSMD38fCRXodHr6A","y":"OUsdjhWYTKqt44se4xnyNJM_YbYUpayXeojo-qMD1d0","crv":"P-256","d":"UeigYzUuBR8c3xQ-L8WjAs8jC2_gNEJyDMqyvTVw23I"} });
export const TEST_JWK = {"kty":"EC","x":"FY2W0pa9OUUwF1_lrJPZUJZbemaSSMD38fCRXodHr6A","y":"OUsdjhWYTKqt44se4xnyNJM_YbYUpayXeojo-qMD1d0","crv":"P-256","kid":"acceptance-tests","use":"sig","alg":"ES256"};
export const ISSUER = env("AUTH_ISSUER", "https://id.ridenow.test");
const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
/** Plays the identity service. */
export function newToken(sub: string, claims: object = {}, header: object = {}, key = TEST_KEY): string {
  const input = part({ alg: "ES256", typ: "JWT", kid: TEST_JWK.kid, ...header }) + "." + part({ iss: ISSUER, aud: "ridenow", sub, iat: nowSec(), exp: nowSec() + 300, ...claims });
  return input + "." + sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
}
const open = new Set<Person>();
/** Closes all connections of this file. Otherwise, the process does not end. */
export const hangUp = (): void => { for (const p of open) p.hangUp(); };
export class Person {
  readonly id = randomUUID();
  ws?: WsClient;
  /** How each connection has ended. */
  closes: (WsClosed & { at: number })[] = [];
  #token?: { value: string; until: number };
  constructor(readonly role: "rider" | "driver") {}
  /** Tokens live for five minutes, so a long test needs more than one. */
  get token(): string {
    if (!this.#token || Date.now() > this.#token.until) this.#token = { value: newToken(this.id, { role: this.role }), until: Date.now() + 240_000 };
    return this.#token.value;
  }
  send = <T = any>(method: string, path: string, opts: RequestOptions = {}) => request<T>(method, path, { token: this.token, timeoutMs: 20_000, ...opts });
  get = <T = any>(path: string) => this.send<T>("GET", path);
  post = <T = any>(path: string, json?: unknown, opts: RequestOptions = {}) => this.send<T>("POST", path, { ...(json === undefined ? {} : { json }), ...opts });
  streamPath = async (token = this.token): Promise<string> => `/stream?ticket=${encodeURIComponent(ok(await api.post<{ ticket: string }>("/stream/tickets", { token }), 201).ticket)}`;
  async connect(token?: string): Promise<WsClient> {
    const ws = await connectWs(await this.streamPath(token));
    await ws.next((m) => m.type === "welcome");
    void ws.closed.then((c) => { this.closes.push({ ...c, at: Date.now() }); });
    open.add(this);
    return (this.ws = ws);
  }
  hangUp(): void { void this.ws?.close(); open.delete(this); }
  ride = async (id: string): Promise<Ride> => ok(await this.get<Ride>(`/rides/${id}`));
  /** Waits until the ride has one of these statuses. */
  until = (id: string, statuses: Ride["status"][], timeoutMs = 20_000): Promise<Ride> => waitFor(async () => { const r = await this.ride(id); return statuses.includes(r.status) && r; }, { timeoutMs, intervalMs: 100, what: `ride ${id} to be ${statuses.join(" or ")}` });
}
export class Rider extends Person {
  constructor() { super("rider"); }
  nearby = async (p: Position, more = ""): Promise<Nearby> => ok(await this.get<Nearby>(`/drivers/nearby?lat=${p.lat}&lng=${p.lng}${more}`));
  quote = async (pickup: Position, vehicle_class: VehicleClass = "standard", destination = from(pickup, 4_000, 3_000)): Promise<Quote> => ok(await this.post<Quote>("/quotes", { pickup, destination, vehicle_class }), 201);
  order = (quote_id: string, idempotencyKey: string = randomUUID(), headers: Record<string, string> = {}) => this.post<Ride>("/rides", { quote_id }, { idempotencyKey, headers });
  request = async (pickup: Position, vehicle_class?: VehicleClass): Promise<Ride> => ok(await this.order((await this.quote(pickup, vehicle_class)).id), 201);
}
/** A driver whose phone reports the position twice per second, and connects again when the connection is lost. */
export class Car extends Person {
  position!: Position;
  seq = 0;
  reconnects = 0;
  /** Offers that nobody has looked at. */
  offers: Offer[] = [];
  /** What to do with an offer. Without this, somebody has to look at `offers`. */
  onOffer?: (offer: Offer) => unknown;
  #timer?: NodeJS.Timeout;
  #seen = new Set<string>();
  constructor(readonly vehicle: Vehicle = { plate: uniq("B").slice(0, 15), model: "Corolla", class: "standard" }, readonly display_name = uniq("Dana")) { super("driver"); }
  register = async (): Promise<Driver> => ok(await this.send<Driver>("PUT", "/me/driver", { json: { display_name: this.display_name, vehicle: this.vehicle } }));
  report(): void {
    if (this.ws) { this.seq++; try { this.ws.send({ type: "position", seq: this.seq, position: this.position, recorded_at: new Date().toISOString() }); } catch { /* the next connection sends it */ } }
    for (const m of this.ws?.messages ?? []) if (m.type === "offer" && !this.#seen.has(m.offer.id)) { this.#seen.add(m.offer.id); if (this.onOffer) void this.onOffer(m.offer); else this.offers.push(m.offer); }
  }
  /** Goes online, and is on the map when this returns. */
  async start(position: Position): Promise<this> {
    this.position = position;
    await this.register();
    await this.connect();
    this.report();
    await this.ws!.next((m) => m.type === "ack" && m.seq >= 1);
    this.#timer = setInterval(() => this.report(), 500);
    return this;
  }
  /** Moves, and waits until the server has it. */
  async moveTo(position: Position): Promise<void> { this.position = position; this.report(); const n = this.seq; await this.ws!.next((m) => m.type === "ack" && m.seq >= n); }
  /** Behaves like a good client: comes back after a short random pause. */
  stayOnline(): this {
    const again = async (): Promise<void> => {
      for (;;) {
        await sleep(Math.random() * 2_000);
        if (!this.#timer) return;
        try { this.seq = 0; await this.connect(); this.reconnects++; this.report(); void this.ws!.closed.then(again); return; } catch { /* try again */ }
      }
    };
    void this.ws!.closed.then(again);
    return this;
  }
  override hangUp(): void { clearInterval(this.#timer); this.#timer = undefined; super.hangUp(); }
  nextOffer = (timeoutMs = 10_000): Promise<Offer> => waitFor(() => { this.report(); return this.offers.shift(); }, { timeoutMs, intervalMs: 50, what: "an offer" });
  accept = (o: Offer) => this.post<Ride>(`/offers/${o.id}/acceptance`);
  refuse = (o: Offer) => this.post(`/offers/${o.id}/refusal`);
  step = (rideId: string, step: "arrival" | "start" | "completion") => this.post<Ride>(`/rides/${rideId}/${step}`);
}
/** Several drivers, some at a time. */
export const newCars = (places: Position[]): Promise<Car[]> => inGroups(places, 10, (p) => new Car().start(p));
export const ringOf = (n: number, radius: number, city: Position): Position[] => Array.from({ length: n }, (_, i) => from(city, Math.cos((i / n) * 2 * Math.PI) * radius, Math.sin((i / n) * 2 * Math.PI) * radius));
/** A rider and a driver who have found each other. */
export async function matched(city = newCity()): Promise<{ rider: Rider; car: Car; ride: Ride; city: Position }> {
  const [rider, car] = [new Rider(), await new Car().start(from(city, 300, 0))];
  await rider.connect();
  const ride = await rider.request(city);
  const offer = await car.nextOffer();
  assert.equal(offer.ride_id, ride.id);
  return { rider, car, ride: ok(await car.accept(offer)), city };
}
/** From the first to the last step. */
export async function wholeRide(city = newCity()): Promise<{ rider: Rider; car: Car; ride: Ride }> {
  const { rider, car, ride } = await matched(city);
  for (const s of ["arrival", "start", "completion"] as const) ok(await car.step(ride.id, s));
  return { rider, car, ride: await rider.ride(ride.id) };
}

// ---------- operators ----------

const OPERATOR_KEY = env("OPERATOR_KEY", "only-for-acceptance-tests");
export const operator = {
  get: <T = any>(path: string) => api.get<T>("/operations" + path, { apiKey: OPERATOR_KEY }),
  post: <T = any>(path: string, json?: unknown) => api.post<T>("/operations" + path, { apiKey: OPERATOR_KEY, ...(json === undefined ? {} : { json }) }),
};
export const locate = async (driverId: string): Promise<DriverLocation> => ok(await operator.get<DriverLocation>(`/drivers/${driverId}`));
export const shardNames = async (): Promise<string[]> => ok(await operator.get<Shards>("/shards")).shards.map((s) => s.name);
/** One call has at most 1,000 positions, so many of them need several calls. */
export async function simulate(shards: string[], positions: Position[]): Promise<{ cell: string; shard: string }[]> {
  const out: { cell: string; shard: string }[] = [];
  for (let i = 0; i < positions.length; i += 1000) out.push(...ok(await operator.post<{ assignments: { cell: string; shard: string }[] }>("/ring/simulation", { shards, positions: positions.slice(i, i + 1000) })).assignments);
  return out;
}
/** The law of RideNow. */
export async function invariants(): Promise<void> {
  assert.deepEqual(ok(await operator.get("/invariants")), { rides_with_two_drivers: 0, drivers_with_two_rides: 0, drivers_with_two_open_offers: 0, rides_searching_too_long: 0 });
}

// ---------- topics, through the HTTP proxy of Redpanda ----------

const PROXY = env("REDPANDA_PROXY_URL", "http://localhost:18082").replace(/\/+$/, "");
const BINARY = "application/vnd.kafka.binary.v2+json";
export const TRIPS = "ridenow.trips";
export interface TopicRecord { topic: string; partition: number; offset: number; key: string; value: string; message: any }
const partitions = new Map<string, Map<number, { next: number; records: TopicRecord[] }>>();
const text = (b64: string | null) => (b64 === null ? "" : Buffer.from(b64, "base64").toString("utf8"));
/** All records of a topic. Reads only what is new since the last call. */
export async function readTopic(topic: string): Promise<TopicRecord[]> {
  const known = partitions.get(topic) ?? new Map<number, { next: number; records: TopicRecord[] }>();
  partitions.set(topic, known);
  const count = Number(env("TOPIC_PARTITIONS", "6"));
  await Promise.all(Array.from({ length: count }, async (_, p) => {
    const state = known.get(p) ?? { next: 0, records: [] };
    known.set(p, state);
    for (;;) {
      const res = await request("GET", PROXY + "/topics/" + topic + "/partitions/" + p + "/records?offset=" + state.next + "&timeout=200&max_bytes=1000000", { headers: { accept: BINARY } });
      assert.equal(res.status, 200, "Cannot read " + topic + ", partition " + p + ": " + res.status + " " + res.text.slice(0, 200) + ". Set TOPIC_PARTITIONS and REDPANDA_PROXY_URL");
      const batch = (typeof res.body === "object" ? res.body : JSON.parse(res.text)) as { partition: number; offset: number; key: string | null; value: string | null }[];
      if (batch.length === 0) return;
      for (const r of batch) {
        let message: any;
        try { message = JSON.parse(text(r.value)); } catch { /* one of the broken ones */ }
        state.records.push({ topic, partition: p, offset: r.offset, key: text(r.key), value: text(r.value), message });
        state.next = r.offset + 1;
      }
    }
  }));
  return [...known.values()].flatMap((s) => s.records);
}
/** All events of one ride, in their order. */
export const eventsOf = async (rideId: string): Promise<TopicRecord[]> => (await readTopic(TRIPS)).filter((r) => r.message?.ride_id === rideId);
/** Writes records, and says where they are now. */
export async function send(topic: string, records: { partition: number; key: string; value: string }[]): Promise<{ partition: number; offset: number }[]> {
  const res = await request("POST", PROXY + "/topics/" + topic, { headers: { "content-type": BINARY, accept: "application/vnd.kafka.v2+json" }, body: JSON.stringify({ records: records.map((r) => ({ partition: r.partition, key: Buffer.from(r.key).toString("base64"), value: Buffer.from(r.value).toString("base64") })) }) });
  assert.equal(res.status, 200, "Cannot write into " + topic + ": " + res.status + " " + res.text.slice(0, 200));
  return JSON.parse(res.text).offsets;
}

// ---------- commands and numbers ----------

export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}
const run = promisify(exec);
/** Runs one of the optional commands, for example SHARD_CUT_CMD. */
export const command = (name: string): string | undefined => process.env[name]?.trim() || undefined;
export async function runCommand(cmd: string, more: Record<string, string> = {}, timeoutMs = 240_000): Promise<string> { return (await run(cmd, { timeout: timeoutMs, env: { ...process.env, ...more } })).stdout; }
export interface Outcome { status: string; ms: number }
const outcome = async (send: () => Promise<ApiResponse>): Promise<Outcome> => {
  const started = performance.now();
  try { const r = await send(); return { status: answer(r), ms: r.ms }; } catch (e) { return { status: "network error: " + (e as Error).message, ms: performance.now() - started }; }
};
/** Sends requests at a steady rate until stop() is called. Requests do not wait for each other. */
export function steadyLoad(perSecond: number, send: () => Promise<ApiResponse>): { stop(): Promise<Outcome[]> } {
  const calls: Promise<Outcome>[] = [];
  const started = performance.now();
  const timer = setInterval(() => { while (calls.length < ((performance.now() - started) / 1000) * perSecond) calls.push(outcome(send)); }, 10);
  return { stop: () => { clearInterval(timer); return Promise.all(calls); } };
}
export function tally(list: { status: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { status } of list) out[status] = (out[status] ?? 0) + 1;
  return out;
}
/** Runs the work in small groups, so that preparing data is not a load test. */
export async function inGroups<T, R>(items: T[], size: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map((x, n) => fn(x, i + n)))));
  return out;
}
export { sleep };

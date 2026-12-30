/** Customers, sales, the provider of payments and the topics of FlashCart. Every test makes its own data. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { createPrivateKey, randomUUID, sign } from "node:crypto";
import { promisify } from "node:util";
import { api, env, expectStatus, nowSec, request, sleep, startMockServer, uniq, waitFor, type ApiResponse, type MockReply, type MockServer, type ReceivedRequest, type RequestOptions } from "../../tools/acceptance-kit.ts";

export interface Money { amount_minor: number; currency: string }
export interface Product { id: string; name: string; description: string; price: Money; created_at: string }
export interface SaleInput { product_id: string; price: Money; quantity: number; limit_per_customer: number; admissions_per_second: number; waiting_room_size: number; starts_at: string; ends_at: string }
export interface Sale { id: string; product_id: string; product_name: string; price: Money; limit_per_customer: number; starts_at: string; ends_at: string; status: "upcoming" | "live" | "sold_out" | "ended" }
export interface Ticket { id: string; sale_id: string; status: "waiting" | "admitted" | "expired"; position: number; estimated_wait_seconds: number; poll_after_seconds: number; admitted_until: string | null }
export interface Order { id: string; sale_id: string; product_name: string; quantity: number; total: Money; status: "pending" | "confirmed" | "cancelled"; cancelled_reason: "payment_declined" | "payment_timeout" | null; expires_at: string; shipment: { tracking_code: string; created_at: string } | null; created_at: string; updated_at: string }
export interface Stock { sale_id: string; total: number; available: number; reserved: number; sold: number; counter_available: number }
export interface SagaStep { name: string; status: "running" | "done" | "failed"; started_at: string; finished_at: string | null; error: string | null }
export interface Saga { order_id: string; state: "running" | "compensating" | "done"; steps: SagaStep[]; deadline_at: string }
export interface DeadLetter { id: string; topic: string; partition: number; offset: number; consumer: string; error: string; died_at: string; replayed_at: string | null }

export const PRODUCT_FIELDS = "id name description price created_at";
export const SALE_FIELDS = "id product_id product_name price limit_per_customer starts_at ends_at status";
export const TICKET_FIELDS = "id sale_id status position estimated_wait_seconds poll_after_seconds admitted_until";
export const ORDER_FIELDS = "id sale_id product_name quantity total status cancelled_reason expires_at shipment created_at updated_at";
/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }
/** Status and code, for example "409 sold_out". */
export const answer = (res: ApiResponse<any>): string => (res.status < 400 ? String(res.status) : `${res.status} ${res.body?.code ?? "without a code"}`);
export const inSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();

// ---------- customers ----------

/** Everybody can read this key. Its public half belongs into AUTH_JWKS of your *test* cluster, and nowhere else. */
const TEST_KEY = createPrivateKey({ format: "jwk", key: {"kty":"EC","x":"FY2W0pa9OUUwF1_lrJPZUJZbemaSSMD38fCRXodHr6A","y":"OUsdjhWYTKqt44se4xnyNJM_YbYUpayXeojo-qMD1d0","crv":"P-256","d":"UeigYzUuBR8c3xQ-L8WjAs8jC2_gNEJyDMqyvTVw23I"} });
export const TEST_JWK = {"kty":"EC","x":"FY2W0pa9OUUwF1_lrJPZUJZbemaSSMD38fCRXodHr6A","y":"OUsdjhWYTKqt44se4xnyNJM_YbYUpayXeojo-qMD1d0","crv":"P-256","kid":"acceptance-tests","use":"sig","alg":"ES256"};
export const ISSUER = env("AUTH_ISSUER", "https://id.flashcart.test");
const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
/** Plays the identity service of the shop. */
export function newToken(sub: string, claims: object = {}, header: object = {}, key = TEST_KEY): string {
  const input = part({ alg: "ES256", typ: "JWT", kid: TEST_JWK.kid, ...header }) + "." + part({ iss: ISSUER, aud: "flashcart", sub, iat: nowSec(), exp: nowSec() + 3600, ...claims });
  return input + "." + sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
}
export class Customer {
  readonly id = randomUUID();
  readonly token = newToken(this.id);
  send = <T = any>(method: string, path: string, opts: RequestOptions = {}) => request<T>(method, path, { token: this.token, timeoutMs: 20_000, ...opts });
  get = <T = any>(path: string) => this.send<T>("GET", path);
  post = <T = any>(path: string, json?: unknown, opts: RequestOptions = {}) => this.send<T>("POST", path, { ...(json === undefined ? {} : { json }), ...opts });
}
export const customers = (n: number): Customer[] => Array.from({ length: n }, () => new Customer());

// ---------- operators ----------

const OPERATOR_KEY = env("OPERATOR_KEY", "only-for-acceptance-tests");
export const operator = {
  get: <T = any>(path: string) => api.get<T>("/operations" + path, { apiKey: OPERATOR_KEY }),
  post: <T = any>(path: string, json?: unknown) => api.post<T>("/operations" + path, { apiKey: OPERATOR_KEY, ...(json === undefined ? {} : { json }) }),
};
export const EUR = (amount_minor: number): Money => ({ amount_minor, currency: "EUR" });
export const productInput = (fields: object = {}) => ({ name: uniq("Shoe"), description: "Very rare.", price: EUR(15900), ...fields });
export const newProduct = async (fields: object = {}): Promise<Product> => ok(await operator.post<Product>("/products", productInput(fields)), 201);
export const saleInput = (product_id: string, fields: Partial<SaleInput> = {}): SaleInput => ({ product_id, price: EUR(9900), quantity: 10, limit_per_customer: 2, admissions_per_second: 1000, waiting_room_size: 10_000, starts_at: inSeconds(-5), ends_at: inSeconds(3600), ...fields });
export async function newSale(fields: Partial<SaleInput> = {}): Promise<Sale> {
  return ok(await operator.post<Sale>("/sales", saleInput((await newProduct()).id, fields)), 201);
}
/** The numbers of an operator. The sum must be right in every single answer. */
export async function stock(saleId: string): Promise<Stock> {
  const s = ok(await operator.get<Stock>("/sales/" + saleId + "/stock"));
  assert.equal(s.available + s.reserved + s.sold, s.total, "pieces are missing, or are there twice: " + JSON.stringify(s));
  return s;
}
export const saga = async (orderId: string): Promise<Saga> => ok(await operator.get<Saga>("/orders/" + orderId + "/saga"));

// ---------- buying ----------

export const takeTicket = (c: Customer, saleId: string) => c.post<Ticket>("/sales/" + saleId + "/tickets");
/** Takes a ticket, and waits like a real client until it is admitted. */
export async function admitted(c: Customer, saleId: string, timeoutMs = 20_000): Promise<string> {
  const res = await takeTicket(c, saleId);
  expectStatus(res, 200, 201);
  if (res.body.status !== "admitted") await waitFor(async () => ok(await c.get<Ticket>("/tickets/" + res.body.id)).status === "admitted", { timeoutMs, intervalMs: 250, what: "ticket " + res.body.id + " to be admitted" });
  return res.body.id;
}
export const address = { name: "Sam Shopper", street: "Long Street 1", postal_code: "10115", city: "Berlin", country: "DE" };
export const orderInput = (sale_id: string, ticket_id: string, fields: object = {}) => ({ sale_id, ticket_id, quantity: 1, payment_method: "card_ok", address, ...fields });
export const sendOrder = (c: Customer, saleId: string, ticketId: string, fields: object = {}, idempotencyKey: string = randomUUID()) =>
  c.post<Order>("/orders", orderInput(saleId, ticketId, fields), { idempotencyKey });
/** Ticket and order in one step. Gives the answer, whatever it is. */
export const tryToBuy = async (c: Customer, saleId: string, fields: object = {}) => sendOrder(c, saleId, await admitted(c, saleId), fields);
export const buy = async (c: Customer, saleId: string, fields: object = {}): Promise<Order> => ok(await tryToBuy(c, saleId, fields), 202);
export const getOrder = async (c: Customer, id: string): Promise<Order> => ok(await c.get<Order>("/orders/" + id));
export const final = (c: Customer, id: string, timeoutMs = 30_000): Promise<Order> =>
  waitFor(async () => { const o = await getOrder(c, id); return o.status !== "pending" && o; }, { timeoutMs, intervalMs: 200, what: "order " + id + " to be confirmed or cancelled. Do payments and orders run, and is FakePay reachable for them?" });
export async function buyAndPay(c: Customer, saleId: string, fields: object = {}): Promise<Order> {
  const o = await final(c, (await buy(c, saleId, fields)).id);
  assert.equal(o.status, "confirmed", JSON.stringify(o));
  return o;
}
export const RESERVATION_MS = Number(env("RESERVATION_SECONDS", "8")) * 1000;

/** A test before this one may have opened the circuit breaker. Sends orders until one is accepted again. */
export async function openForBusiness(): Promise<void> {
  const sale = await newSale({ quantity: 1000 });
  await waitFor(async () => { const r = await tryToBuy(new Customer(), sale.id); assert.equal(answer(r), "202"); return true; }, { timeoutMs: 40_000, intervalMs: 500, what: "the shop to accept an order" });
}

// ---------- the provider of payments ----------

export interface Payment { id: string; status: "succeeded" | "declined" | "refunded"; decline_code: string | null; amount_minor: number; currency: string; reference: string }
export type Mood = "ok" | "decline" | "error" | "silent" | "takes_and_drops";
/** FakePay with moods. A mood belongs to one card, so tests do not disturb each other. "weather" is for all cards. */
export class FakePay {
  payments = new Map<string, Payment>();
  /** Every attempt to take money. */
  charges: { key: string; card: string; reference: string; at: number }[] = [];
  refunds: { id: string; at: number }[] = [];
  weather: Mood | undefined;
  latencyMs = 5;
  #moods = new Map<string, (n: number) => Mood>();
  private constructor(readonly server: MockServer) {}
  static async start(): Promise<FakePay> {
    const server = await startMockServer(undefined, Number(env("PAYMENT_PROVIDER_PORT", "18112")));
    const pay = new FakePay(server);
    server.reply((req) => pay.#answer(req));
    await openForBusiness();
    return pay;
  }
  /** A new card. The mood can depend on the number of the attempt, which begins with 1. */
  card(mood: Mood | ((n: number) => Mood)): string {
    const token = uniq("card");
    this.#moods.set(token, typeof mood === "function" ? mood : () => mood);
    return token;
  }
  setMood(card: string, mood: Mood): void { this.#moods.set(card, () => mood); }
  of = (orderId: string): Payment[] => [...this.payments.values()].filter((p) => p.reference === orderId);
  chargesOf = (orderId: string) => this.charges.filter((c) => c.reference === orderId);
  /** Money that the shop has now for this order. */
  kept = (orderId: string): number => this.of(orderId).filter((p) => p.status === "succeeded").reduce((sum, p) => sum + p.amount_minor, 0);
  close = () => this.server.close();
  #cardOf = (reference: string) => this.charges.find((c) => c.reference === reference)?.card ?? "";
  #mood(card: string): Mood { return this.weather ?? this.#moods.get(card)?.(this.charges.filter((c) => c.card === card).length) ?? "ok"; }
  async #answer(req: ReceivedRequest): Promise<MockReply> {
    if (req.headers.authorization !== "Bearer " + env("PAYMENT_API_KEY", "fakepay-test-key")) return { status: 401, json: { error: "wrong PAYMENT_API_KEY" } };
    const url = new URL(req.path, "http://fakepay");
    const bad = (mood: Mood): MockReply | undefined => (mood === "error" ? { status: 500, json: { error: "bad day" } } : mood === "silent" ? { delayMs: 5_000, destroy: true } : undefined);
    if (req.method === "POST" && url.pathname === "/v1/payments") {
      const [key, body] = [String(req.headers["idempotency-key"] ?? ""), req.json];
      if (!key) return { status: 400, json: { error: "Idempotency-Key is missing" } };
      this.charges.push({ key, card: body.payment_method, reference: body.reference, at: Date.now() });
      const mood = this.#mood(body.payment_method);
      if (mood === "error" || mood === "silent") return bad(mood)!;
      let p = this.payments.get(key);
      if (!p) {
        const declined = mood === "decline";
        p = { id: uniq("pay"), status: declined ? "declined" : "succeeded", decline_code: declined ? "insufficient_funds" : null, amount_minor: body.amount_minor, currency: body.currency, reference: body.reference };
        this.payments.set(key, p);
      }
      if (mood === "takes_and_drops") return { delayMs: 50, destroy: true };
      return { status: 201, json: p, delayMs: this.latencyMs };
    }
    if (req.method === "GET" && url.pathname === "/v1/payments") {
      const reference = url.searchParams.get("reference") ?? "";
      const mood = this.#mood(this.#cardOf(reference));
      return bad(mood) ?? (mood === "takes_and_drops" ? { destroy: true } : { json: { data: this.of(reference) }, delayMs: this.latencyMs });
    }
    const refund = /^\/v1\/payments\/([^/]+)\/refunds$/.exec(url.pathname);
    const p = [...this.payments.values()].find((x) => x.id === refund?.[1]);
    if (req.method !== "POST" || !p || p.status === "declined") return { status: 404, json: { error: "unknown payment" } };
    const mood = this.#mood(this.#cardOf(p.reference));
    if (mood !== "ok") return bad(mood) ?? { destroy: true };
    if (p.status !== "refunded") this.refunds.push({ id: p.id, at: Date.now() });
    p.status = "refunded";
    return { json: p, delayMs: this.latencyMs };
  }
}

// ---------- topics, through the HTTP proxy of Redpanda ----------

const PROXY = env("REDPANDA_PROXY_URL", "http://localhost:18082").replace(/\/+$/, "");
const BINARY = "application/vnd.kafka.binary.v2+json";
export const TOPICS = { payments: "flashcart.commands.payments", inventory: "flashcart.commands.inventory", shipping: "flashcart.commands.shipping", replies: "flashcart.replies", orders: "flashcart.orders" } as const;
export type Topic = (typeof TOPICS)[keyof typeof TOPICS];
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
export const recordsOf = async (topic: string, orderId: string): Promise<TopicRecord[]> => (await readTopic(topic)).filter((r) => r.message?.order_id === orderId);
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
/** Runs one of the optional commands, for example REDIS_WIPE_CMD. */
export const command = (name: string): string | undefined => process.env[name]?.trim() || undefined;
export async function runCommand(cmd: string, timeoutMs = 180_000): Promise<string> { return (await run(cmd, { timeout: timeoutMs })).stdout; }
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

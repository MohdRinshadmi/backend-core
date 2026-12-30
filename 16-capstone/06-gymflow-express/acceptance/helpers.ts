/** Creates gyms, signs people in like a browser, and plays the payment provider. Every test makes its own data. */
import assert from "node:assert/strict";
import {
  api, burst, collectPages, config, env, expectStatus, request, sleep, startMockServer, totp, uniq, uniqEmail, waitFor, webhookHeaders,
  type ApiResponse, type MockReply, type ReceivedRequest, type RequestOptions,
} from "../../tools/acceptance-kit.ts";

export const PASSWORD = "correct horse battery";
export const COOKIE = "__Host-session";
export interface User { id: string; gym_id: string; role: "member" | "staff"; email: string; display_name: string; created_at: string }
export interface Session { user: User | null; mfa: "not_needed" | "enrollment_required" | "code_required" | "done"; csrf_token: string; expires_at: string }
export interface GymData { id: string; name: string; time_zone: string }
export interface Money { amount_minor: number; currency: string }
export interface Plan { id: string; gym_id: string; name: string; price: Money; interval: "month" | "day"; created_at: string }
export interface Subscription {
  id: string; member_id: string; plan: Plan; status: "pending" | "active" | "past_due" | "cancelled"; cancel_at_period_end: boolean;
  cancelled_reason: "requested" | "payment_failed" | "refunded" | null; current_period_start: string; current_period_end: string;
  next_payment_attempt_at: string | null; created_at: string; cancelled_at: string | null;
}
export interface Invoice {
  id: string; subscription_id: string; period_start: string; period_end: string; amount: Money; status: "open" | "paid" | "uncollectible" | "refunded";
  attempts: { at: string; payment_id: string | null; status: string; failure_code: string | null }[]; created_at: string; paid_at: string | null;
}
export interface GymClass {
  id: string; title: string; trainer_name: string; starts_at: string; local_start: string; time_zone: string; duration_minutes: number; capacity: number;
  booked_count: number; offered_count: number; waitlist_count: number; status: "scheduled" | "cancelled";
}
export interface Booking {
  id: string; class_id: string; member: { id: string; display_name: string }; status: "booked" | "waitlisted" | "offered" | "cancelled" | "expired";
  position: number | null; promotion: "auto" | "offer" | null; offer_expires_at: string | null; created_at: string; updated_at: string;
}

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const USER_FIELDS = "id gym_id role email display_name created_at";
export const SESSION_FIELDS = "user mfa csrf_token expires_at";
export const SUBSCRIPTION_FIELDS = "id member_id plan status cancel_at_period_end cancelled_reason current_period_start current_period_end next_payment_attempt_at created_at cancelled_at";
export const INVOICE_FIELDS = "id subscription_id period_start period_end amount status attempts created_at paid_at";
export const CLASS_FIELDS = "id title trainer_name starts_at local_start time_zone duration_minutes capacity booked_count offered_count waitlist_count status";
export const BOOKING_FIELDS = "id class_id member status position promotion offer_expires_at created_at updated_at";

/** The address of a second replica, or undefined. Tests that need one skip themselves visibly. */
export const secondReplica = process.env.BASE_URL_2?.trim().replace(/\/+$/, "") || undefined;

// ---------- a browser ----------

/** The session cookie line of an answer, split into its value and its attributes in lower case. */
export function sessionCookie(res: ApiResponse): { value: string; attributes: string[] } | undefined {
  const lines = res.headers.getSetCookie().filter((c) => c.startsWith(`${COOKIE}=`));
  assert.ok(lines.length <= 1, "the session cookie is set twice in one answer");
  if (!lines[0]) return undefined;
  const [pair, ...attributes] = lines[0].split(/;\s*/);
  return { value: pair!.slice(COOKIE.length + 1), attributes: attributes.map((a) => a.toLowerCase()) };
}

/** Keeps the cookie and sends the CSRF token, like the web app of GymFlow. */
export class Browser {
  cookie: string | undefined;
  csrf: string | undefined;

  async send<T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      ...(this.cookie === undefined ? {} : { cookie: `${COOKIE}=${this.cookie}` }),
      ...(this.csrf === undefined || method === "GET" ? {} : { "x-csrf-token": this.csrf }),
      ...opts.headers,
    };
    const res = await request<T>(method, path, { ...opts, headers });
    const set = sessionCookie(res);
    if (set) this.cookie = set.value === "" ? undefined : set.value;
    return res;
  }
  get = <T = any>(path: string, opts?: RequestOptions) => this.send<T>("GET", path, opts);
  post = <T = any>(path: string, json?: unknown, opts?: RequestOptions) => this.send<T>("POST", path, { ...(json === undefined ? {} : { json }), ...opts });
  put = <T = any>(path: string, json?: unknown, opts?: RequestOptions) => this.send<T>("PUT", path, { json, ...opts });
  patch = <T = any>(path: string, json?: unknown, opts?: RequestOptions) => this.send<T>("PATCH", path, { json, ...opts });
  delete = <T = any>(path: string, opts?: RequestOptions) => this.send<T>("DELETE", path, opts);

  /** Reads the session and remembers its CSRF token. */
  async session(): Promise<Session> {
    const res = await this.get<Session>("/auth/session");
    expectStatus(res, 200);
    this.csrf = res.body.csrf_token;
    return res.body;
  }
  /** For answers that contain a new session. */
  use(session: Session): Session {
    this.csrf = session.csrf_token;
    return session;
  }
  /** A second browser window with the same cookie. */
  copy(): Browser {
    return Object.assign(new Browser(), { cookie: this.cookie, csrf: this.csrf });
  }
}

export async function newBrowser(): Promise<Browser> {
  const browser = new Browser();
  await browser.session();
  return browser;
}
export async function signIn(email: string, password = PASSWORD): Promise<Browser> {
  const browser = await newBrowser();
  const res = await browser.post<Session>("/auth/login", { email, password });
  expectStatus(res, 200);
  browser.use(res.body);
  return browser;
}

// ---------- the authenticator app ----------

/** Gives each code only once, because the service accepts it only once. Waits if there is no fresh one. */
export class Authenticator {
  #last = 0;
  constructor(readonly secret: string) {}
  async code(): Promise<string> {
    for (;;) {
      const now = Math.floor(Date.now() / 30_000);
      const step = Math.max(this.#last + 1, now);
      if (step <= now + 1) { this.#last = step; return totp(this.secret, { atMs: step * 30_000 }); }
      await sleep(500);
    }
  }
  /** A code that is wrong now and in the next minutes. */
  wrong(n = 0): string {
    const valid = new Set([-3, -2, -1, 0, 1, 2, 3, 4].map((d) => totp(this.secret, { atMs: Date.now() + d * 30_000 })));
    const codes = Array.from({ length: 50 }, (_, i) => String(111_111 + i)).filter((c) => !valid.has(c));
    return codes[n % codes.length]!;
  }
}

// ---------- gyms, staff and members ----------

export interface Member { user: User; browser: Browser }
export interface Gym { gym: GymData; user: User; staff: Browser; app: Authenticator; recoveryCodes: string[] }

export const gymInput = (time_zone = "Europe/Berlin", email = uniqEmail("staff")) => ({ name: uniq("Gym"), time_zone, staff: { email, password: PASSWORD, display_name: "Sam Staff" } });
/** A gym whose staff account has no second factor yet. */
export async function bareGym(time_zone?: string): Promise<{ gym: GymData; user: User }> {
  const res = await api.post("/gyms", { json: gymInput(time_zone) });
  expectStatus(res, 201);
  return { gym: res.body.gym, user: res.body.staff };
}
export async function enroll(browser: Browser): Promise<{ app: Authenticator; recoveryCodes: string[] }> {
  const start = await browser.post("/auth/mfa/totp");
  expectStatus(start, 200);
  const app = new Authenticator(start.body.secret);
  const res = await browser.post("/auth/mfa/totp/confirm", { code: await app.code() });
  expectStatus(res, 200);
  browser.use(res.body.session);
  return { app, recoveryCodes: res.body.recovery_codes };
}
export async function newGym(time_zone?: string): Promise<Gym> {
  const { gym, user } = await bareGym(time_zone);
  const staff = await signIn(user.email);
  return { gym, user, staff, ...(await enroll(staff)) };
}

export async function newAccount(gymId: string, display_name = "Mika Member"): Promise<User> {
  const res = await api.post<User>(`/gyms/${gymId}/members`, { json: { email: uniqEmail("member"), password: PASSWORD, display_name } });
  expectStatus(res, 201);
  return res.body;
}
export async function newMember(g: { gym: GymData }, display_name?: string): Promise<Member> {
  const user = await newAccount(g.gym.id, display_name);
  return { user, browser: await signIn(user.email) };
}
export const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
export async function givePass(g: Gym, m: Member, hours = 24 * 30): Promise<void> {
  expectStatus(await g.staff.post("/passes", { member_id: m.user.id, valid_until: inHours(hours) }), 201);
}
/** Members who may book, because they have a pass. This needs no payment provider. */
export const passMembers = (g: Gym, n: number): Promise<Member[]> =>
  Promise.all(Array.from({ length: n }, async () => { const m = await newMember(g); await givePass(g, m); return m; }));

// ---------- classes ----------

export const classInput = (capacity: number, fields: object = {}) => ({ title: "Spinning", trainer_name: "Toni Trainer", starts_at: inHours(48), duration_minutes: 45, capacity, ...fields });
export async function newClass(g: Gym, capacity: number, fields?: object): Promise<GymClass> {
  const res = await g.staff.post<GymClass>("/classes", classInput(capacity, fields));
  expectStatus(res, 201);
  return res.body;
}
export const book = (m: Member, classId: string) => m.browser.post<Booking>(`/classes/${classId}/bookings`);
export async function mustBook(m: Member, classId: string, status: Booking["status"]): Promise<Booking> {
  const res = await book(m, classId);
  expectStatus(res, 201);
  assert.equal(res.body.status, status);
  return res.body;
}
export const cancelBooking = (who: Browser, id: string) => who.delete(`/bookings/${id}`);
export async function booking(who: Browser, id: string): Promise<Booking> {
  const res = await who.get<Booking>(`/bookings/${id}`);
  expectStatus(res, 200);
  return res.body;
}
export async function getClass(who: Browser, id: string): Promise<GymClass> {
  const res = await who.get<GymClass>(`/classes/${id}`);
  expectStatus(res, 200);
  return res.body;
}
/** Everybody who has a place, an offer or a position, in the order of the list. Also checks that the counters agree with it. */
export async function roster(g: Gym, classId: string): Promise<Booking[]> {
  const list = await collectPages<Booking>(`/classes/${classId}/bookings?limit=100`, { headers: { cookie: `${COOKIE}=${g.staff.cookie}` } });
  const c = await getClass(g.staff, classId);
  const count = (status: string) => list.filter((b) => b.status === status).length;
  assert.deepEqual([c.booked_count, c.offered_count, c.waitlist_count], [count("booked"), count("offered"), count("waitlisted")], "the counters of the class do not agree with the list");
  assert.ok(c.booked_count + c.offered_count <= c.capacity, `${c.booked_count} booked and ${c.offered_count} offered, but only ${c.capacity} places`);
  return list;
}

// ---------- plans and subscriptions ----------

export const planInput = (interval: "month" | "day" = "month", amount_minor = 2990) => ({ name: uniq("Plan"), price: { amount_minor, currency: "EUR" }, interval });
export async function newPlan(g: Gym, interval?: "month" | "day", amount?: number): Promise<Plan> {
  const res = await g.staff.post<Plan>("/plans", planInput(interval, amount));
  expectStatus(res, 201);
  return res.body;
}
export const trySubscribe = (m: Member, plan_id: string, payment_method_token: string, opts: RequestOptions = {}) =>
  m.browser.post<Subscription>("/subscriptions", { plan_id, payment_method_token }, { timeoutMs: 20_000, idempotencyKey: uniq("key"), ...opts });
export async function subscribe(m: Member, plan: Plan, token: string): Promise<Subscription> {
  const res = await trySubscribe(m, plan.id, token);
  expectStatus(res, 201);
  return res.body;
}
export async function subscription(who: Browser, id: string): Promise<Subscription> {
  const res = await who.get<Subscription>(`/subscriptions/${id}`);
  expectStatus(res, 200);
  return res.body;
}
export const subscriptionBecomes = (who: Browser, id: string, status: Subscription["status"], timeoutMs = 15_000) =>
  waitFor(async () => { const s = await subscription(who, id); return s.status === status && s; }, { timeoutMs, intervalMs: 100, what: `subscription ${id} to become ${status}` });
/** Oldest first. */
export async function invoices(who: Browser, id: string): Promise<Invoice[]> {
  return (await collectPages<Invoice>(`/subscriptions/${id}/invoices?limit=100`, { headers: { cookie: `${COOKIE}=${who.cookie}` } })).reverse();
}
/** The most important rule of billing: one invoice for each period, without a gap and without an overlap. */
export function expectNoGaps(list: Invoice[]): void {
  list.slice(1).forEach((inv, i) => assert.equal(Date.parse(inv.period_start), Date.parse(list[i]!.period_end), `invoice ${i + 2} does not start where invoice ${i + 1} ends`));
}
export async function membership(m: Member): Promise<{ can_enter: boolean; can_book: boolean; pass_valid_until: string | null; subscription: Subscription | null }> {
  const res = await m.browser.get("/me/membership");
  expectStatus(res, 200);
  return res.body;
}

/** These must have the same values as in your service. */
export const DAY_MS = Number(env("BILLING_DAY_SECONDS", "5")) * 1000;
export const DUNNING_MS = env("DUNNING_DELAYS_SECONDS", "2,2").split(",").map((s) => Number(s) * 1000);
export const RECONCILE_MS = Number(env("RECONCILE_AFTER_SECONDS", "3")) * 1000;

// ---------- the payment provider ----------

/** Test values, not secrets. Your service must be started with the same ones. */
export const WEBHOOK_SECRETS = env(
  "PAYMENT_WEBHOOK_SECRETS", "whsec_Z3ltZmxvdy10ZXN0LXNlY3JldC1udW1iZXItb25l whsec_Z3ltZmxvdy10ZXN0LXNlY3JldC1udW1iZXItdHdv",
).trim().split(/\s+/);
export const PAYMENT_API_KEY = env("PAYMENT_API_KEY", "test-payment-api-key");

export interface Payment extends Money { id: string; status: "pending" | "succeeded" | "failed" | "refunded"; failure_code: string | null; reference: string; payment_method: string }
/**
 * What happens to a payment:
 * - `ok`: accepted, and `payment.succeeded` follows
 * - `declined`: accepted, and `payment.failed` follows
 * - `refused`: answered with 402, no payment is created
 * - `silent`: accepted, and no event ever arrives
 * - `early`: the event arrives before the answer
 * - `lost`: the payment is created, but the connection breaks. With the same key, the second request gets the normal answer
 */
export type Outcome = "ok" | "declined" | "refused" | "silent" | "early" | "lost";
export interface Provider {
  /** A new card. Each new payment uses the next outcome, and then the last one again and again. */
  card(...outcomes: Outcome[]): string;
  /** Payments that were really created with this card, in order. */
  payments(card: string): Payment[];
  /** Every request to create a payment with this card, repeated ones as well. */
  posts(card: string): ReceivedRequest[];
  close(): Promise<void>;
}

/** Plays FakePay on the port that your service was started with. A second test file waits here until the first is finished. */
export async function startProvider(): Promise<Provider> {
  const port = Number(env("PAYMENT_MOCK_PORT", "18106"));
  const cards = new Map<string, Outcome[]>();
  const payments = new Map<string, { payment: Payment; outcome: Outcome; asked: number }>(); // by idempotency key
  const refusals = new Map<string, number>();
  let open = true;
  const decide = async (payment: Payment, status: "succeeded" | "failed") => {
    payment.status = status;
    payment.failure_code = status === "failed" ? "insufficient_funds" : null;
    const id = uniq("msg");
    for (let i = 0; i < 20 && open; i++) { // like a real provider: again until it gets a 2xx
      const res = await sendEvent(eventBody(`payment.${status}`, payment), { id }).catch(() => undefined);
      if (res && res.status < 300) return;
      await sleep(250);
    }
  };
  const later = (payment: Payment, status: "succeeded" | "failed") => { setTimeout(() => void decide(payment, status), 50); };

  const answer = async (req: ReceivedRequest): Promise<MockReply> => {
    if (req.headers.authorization !== `Bearer ${PAYMENT_API_KEY}`) return { status: 401, json: { code: "wrong_api_key" } };
    if (req.method === "GET") {
      const found = [...payments.values()].find((p) => req.path === `/v1/payments/${p.payment.id}`);
      return found ? { json: found.payment } : { status: 404, json: { code: "unknown_payment" } };
    }
    const key = req.headers["idempotency-key"];
    if (req.method !== "POST" || req.path !== "/v1/payments" || typeof key !== "string") return { status: 400, json: { code: "bad_request" } };
    const { amount_minor, currency, reference, payment_method } = req.json;
    let entry = payments.get(key);
    if (!entry) {
      const outcomes = cards.get(payment_method);
      const n = [...payments.values()].filter((p) => p.payment.payment_method === payment_method).length + (refusals.get(payment_method) ?? 0);
      const outcome = outcomes?.[Math.min(n, outcomes.length - 1)] ?? "refused"; // cards of earlier test runs are unknown
      if (outcome === "refused") {
        refusals.set(payment_method, (refusals.get(payment_method) ?? 0) + 1);
        return { status: 402, json: { code: "card_declined" } };
      }
      entry = { payment: { id: uniq("pay"), status: "pending", failure_code: null, amount_minor, currency, reference, payment_method }, outcome, asked: 0 };
      payments.set(key, entry);
    }
    const { payment, outcome } = entry;
    const first = ++entry.asked === 1;
    if (outcome === "lost" && first) return { destroy: true };
    if (outcome === "early" && first) await decide(payment, "succeeded");
    if (outcome === "ok" && first) later(payment, "succeeded");
    if (outcome === "declined" && first) later(payment, "failed");
    if (outcome === "lost" && entry.asked === 2) later(payment, "succeeded");
    return { status: 201, json: { ...payment, status: "pending", failure_code: null } };
  };
  const server = await (async () => {
    for (const start = Date.now(); ; await sleep(250)) {
      try {
        return await startMockServer(answer, port);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EADDRINUSE" || Date.now() - start > 300_000) throw e;
      }
    }
  })();
  return {
    card: (...outcomes) => { const token = uniq("pm"); cards.set(token, outcomes); return token; },
    payments: (card) => [...payments.values()].map((p) => p.payment).filter((p) => p.payment_method === card),
    posts: (card) => server.requests.filter((r) => r.method === "POST" && r.json?.payment_method === card),
    close: () => { open = false; return server.close(); },
  };
}

export const eventBody = (type: string, p: Payment, changes: object = {}) =>
  JSON.stringify({ type, timestamp: new Date().toISOString(), data: { payment_id: p.id, reference: p.reference, amount_minor: p.amount_minor, currency: p.currency, ...(p.failure_code ? { failure_code: p.failure_code } : {}), ...changes } });
export const sendEvent = (body: string, { id, timestamp, secret = WEBHOOK_SECRETS[0]!, headers = {} }: { id?: string; timestamp?: number; secret?: string; headers?: Record<string, string> } = {}): Promise<ApiResponse> =>
  api.post("/webhooks/payments", { body, headers: { ...webhookHeaders(secret, body, { ...(id ? { id } : {}), ...(timestamp ? { timestamp } : {}) }), ...headers } });

// ---------- the door and the operator ----------

export interface Device { id: string; key: string }
export async function newDevice(g: Gym): Promise<Device> {
  const res = await g.staff.post("/devices", { name: uniq("Door") });
  expectStatus(res, 201);
  return res.body;
}
export async function checkInCode(m: Member): Promise<string> {
  const res = await m.browser.post<{ code: string; expires_at: string }>("/me/check-in-code");
  expectStatus(res, 200);
  return res.body.code;
}
export const checkIn = (device: Device, code: string, idempotencyKey = uniq("scan"), base = "") => api.post(`${base}/check-ins`, { apiKey: device.key, idempotencyKey, json: { code } });

export const operatorKey = () => env("OPERATOR_API_KEY");

// ---------- many requests at once ----------

/** Runs n requests together and returns their answers. A broken connection fails the test. */
export async function together<T>(n: number, fn: (i: number) => Promise<ApiResponse<T>>): Promise<ApiResponse<T>[]> {
  return (await burst(n, fn)).map((r) => { if (r.status === "rejected") throw r.reason; return r.value; });
}
export const statuses = (answers: ApiResponse[]) => {
  const counts: Record<string, number> = {};
  for (const a of answers) counts[a.status] = (counts[a.status] ?? 0) + 1;
  return counts;
};
export const origin = () => new URL(config.baseUrl).origin;

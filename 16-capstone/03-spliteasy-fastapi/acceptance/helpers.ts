/** Builds groups, expenses and settlements, and plays the payment provider. Every test makes its own data. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  api, collectPages, config, env, expectStatus, sleep, startMockServer, uniq, uniqEmail, waitFor, webhookHeaders,
  type ApiResponse, type MockReply, type ReceivedRequest, type RequestOptions,
} from "../../tools/acceptance-kit.ts";

export const PASSWORD = "correct horse battery";

export interface User { id: string; email: string; display_name: string; created_at: string }
export interface Session { user: User; token: string }
export interface Money { amount_minor: number; currency: string }
export interface UserAmount { user_id: string; amount_minor: number }
export interface Group { id: string; name: string; currency: string; members: { user_id: string; display_name: string; role: "owner" | "member" }[]; created_at: string }
export interface Expense {
  id: string; group_id: string; description: string; amount: Money; paid_by: string; occurred_on: string; split_type: string; shares: UserAmount[];
  status: "active" | "voided"; created_by: string; created_at: string; voided_at: string | null;
}
export interface Entry { id: string; type: "expense" | "expense_void" | "settlement" | "settlement_refund"; source_id: string; created_at: string; postings: UserAmount[] }
export interface Balances { currency: string; balances: UserAmount[]; suggested_transfers: { from_user_id: string; to_user_id: string; amount_minor: number }[] }
export interface Settlement {
  id: string; group_id: string; from_user_id: string; to_user_id: string; amount: Money; method: "cash" | "card";
  status: "pending" | "succeeded" | "failed" | "refunded"; checkout_url: string | null; created_by: string; created_at: string; updated_at: string;
}
export interface Export {
  id: string; group_id: string; status: "queued" | "running" | "ready" | "failed"; rows_done: number; rows_total: number | null;
  download_url: string | null; download_expires_at: string | null; created_at: string; finished_at: string | null;
}

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const EXPENSE_FIELDS = "id group_id description amount paid_by occurred_on split_type shares status created_by created_at voided_at";
export const SETTLEMENT_FIELDS = "id group_id from_user_id to_user_id amount method status checkout_url created_by created_at updated_at";

// ---------- accounts and groups ----------

export async function login(email: string, password = PASSWORD): Promise<Session> {
  const res = await api.post("/auth/login", { json: { email, password } });
  expectStatus(res, 200);
  const token: string = res.body.access_token;
  const me = await api.get<User>("/me", { token });
  expectStatus(me, 200);
  return { user: me.body, token };
}

export async function newUser(display_name = "Alex Example"): Promise<Session> {
  const email = uniqEmail("flatmate");
  expectStatus(await api.post("/auth/register", { json: { email, password: PASSWORD, display_name } }), 201);
  return login(email);
}

export async function invite(who: Session, groupId: string): Promise<string> {
  const res = await api.post(`/groups/${groupId}/invitations`, { token: who.token });
  expectStatus(res, 201);
  return res.body.token;
}
export const accept = (who: Session | undefined, token: string) => api.post<Group>("/invitations/accept", { token: who?.token, json: { token } });

/** A group with this many members. The first one is the owner. */
export async function newGroup(size: number, currency = "EUR"): Promise<{ id: string; people: Session[] }> {
  const people = await Promise.all(Array.from({ length: size }, () => newUser()));
  const res = await api.post<Group>("/groups", { token: people[0]!.token, json: { name: uniq("Flat"), currency } });
  expectStatus(res, 201);
  for (const person of people.slice(1)) expectStatus(await accept(person, await invite(people[0]!, res.body.id)), 200);
  return { id: res.body.id, people };
}

// ---------- expenses and balances ----------

export const equally = (...people: Session[]) => ({ type: "equal", participants: people.map((p) => ({ user_id: p.user.id })) });
export const expenseInput = (payer: Session, amount_minor: number, split: object, fields: object = {}) => ({
  description: "Groceries", amount: { amount_minor, currency: "EUR" }, paid_by: payer.user.id, occurred_on: "2027-03-01", split, ...fields,
});
export const tryExpense = (who: Session, groupId: string, json: object, opts: RequestOptions = {}) => api.post<Expense>(`/groups/${groupId}/expenses`, { token: who.token, json, ...opts });

export async function addExpense(payer: Session, groupId: string, amount: number, split: object, fields: object = {}): Promise<Expense> {
  const res = await tryExpense(payer, groupId, expenseInput(payer, amount, split, fields));
  expectStatus(res, 201);
  return res.body;
}

export async function balancesOf(who: Session, groupId: string): Promise<Balances & { of(person: Session): number }> {
  const res = await api.get<Balances>(`/groups/${groupId}/balances`, { token: who.token });
  expectStatus(res, 200);
  assert.equal(res.body.balances.reduce((sum, b) => sum + b.amount_minor, 0), 0, "balances must add up to zero");
  return { ...res.body, of: (person) => res.body.balances.find((b) => b.user_id === person.user.id)?.amount_minor ?? 0 };
}

export async function ledgerOf(who: Session, groupId: string): Promise<Entry[]> {
  const entries = await collectPages<Entry>(`/groups/${groupId}/ledger?limit=100`, { token: who.token });
  for (const e of entries) assert.equal(e.postings.reduce((sum, p) => sum + p.amount_minor, 0), 0, `entry ${e.id} is not balanced`);
  return entries;
}

// ---------- settlements ----------

export const trySettle = (from: Session, to: Session, groupId: string, amount_minor: number, method: "cash" | "card", opts: RequestOptions & { by?: Session; fields?: object } = {}) => {
  const { by = from, fields, ...rest } = opts;
  return api.post<Settlement>(`/groups/${groupId}/settlements`, {
    token: by.token, idempotencyKey: uniq("key"), timeoutMs: 20_000,
    json: { from_user_id: from.user.id, to_user_id: to.user.id, amount: { amount_minor, currency: "EUR" }, method, ...fields }, ...rest,
  });
};

export async function settle(from: Session, to: Session, groupId: string, amount: number, method: "cash" | "card"): Promise<Settlement> {
  const res = await trySettle(from, to, groupId, amount, method);
  expectStatus(res, 201);
  return res.body;
}

export async function settlement(who: Session, s: Settlement): Promise<Settlement> {
  const res = await api.get<Settlement>(`/groups/${s.group_id}/settlements/${s.id}`, { token: who.token });
  expectStatus(res, 200);
  return res.body;
}
export const settlementBecomes = (who: Session, s: Settlement, status: Settlement["status"], timeoutMs = 10_000) =>
  waitFor(async () => (await settlement(who, s)).status === status, { timeoutMs, what: `settlement ${s.id} to become ${status}` });

/** Two flatmates. The second one owes the first one this amount. */
export async function debt(amount: number): Promise<{ id: string; lender: Session; debtor: Session }> {
  const { id, people } = await newGroup(2);
  const [lender, debtor] = people as [Session, Session];
  await addExpense(lender, id, amount, equally(debtor));
  return { id, lender, debtor };
}

// ---------- the payment provider ----------

/** Test values, not secrets. Your service must be started with the same ones. */
export const WEBHOOK_SECRETS = env(
  "PAYMENT_WEBHOOK_SECRETS", "whsec_c3BsaXRlYXN5LXRlc3Qtc2VjcmV0LW51bWJlci1vbmU= whsec_c3BsaXRlYXN5LXRlc3Qtc2VjcmV0LW51bWJlci10d28=",
).trim().split(/\s+/);
export const PAYMENT_API_KEY = env("PAYMENT_API_KEY", "test-payment-api-key");

interface Payment extends Money { id: string; status: Settlement["status"]; reference: string; checkout_url: string }
export interface Provider {
  /** Requests to POST /v1/payments that belong to this group's settlements, found by amount. */
  posts(amount: number): ReceivedRequest[];
  /** Changes the answers to POST /v1/payments for one amount. Return undefined for the normal answer. */
  on(amount: number, handler: (payment: Payment, attempt: number) => Promise<MockReply | undefined> | MockReply | undefined): void;
  payment(settlementId: string): Payment;
  close(): Promise<void>;
}

/**
 * Plays FakePay on the port that your service was started with. Only one test file can do this at a time, so a second one
 * waits here until the first is finished. Each test uses its own amount, which tells the requests apart.
 */
export async function startProvider(): Promise<Provider> {
  const port = Number(env("PAYMENT_MOCK_PORT", "18100"));
  const payments = new Map<string, Payment>(); // by idempotency key
  const handlers = new Map<number, Parameters<Provider["on"]>[1]>();
  const attempts = new Map<number, number>();
  const answer = async (req: ReceivedRequest): Promise<MockReply> => {
    if (req.headers.authorization !== `Bearer ${PAYMENT_API_KEY}`) return { status: 401, json: { error: "wrong API key" } };
    if (req.method === "GET") {
      const found = [...payments.values()].find((p) => req.path === `/v1/payments/${p.id}`);
      return found ? { json: found } : { status: 404, json: { error: "unknown payment" } };
    }
    const key = req.headers["idempotency-key"];
    if (req.method !== "POST" || req.path !== "/v1/payments" || typeof key !== "string") return { status: 400, json: { error: "bad request" } };
    const { amount_minor, currency, reference } = req.json;
    let payment = payments.get(key);
    if (!payment) {
      const id = uniq("pay");
      payment = { id, status: "pending", amount_minor, currency, reference, checkout_url: `https://fakepay.example/checkout/${id}` };
      payments.set(key, payment);
    }
    const attempt = (attempts.get(amount_minor) ?? 0) + 1;
    attempts.set(amount_minor, attempt);
    return (await handlers.get(amount_minor)?.(payment, attempt)) ?? { status: 201, json: payment };
  };
  const server = await (async () => {
    for (const start = Date.now(); ; await sleep(250)) {
      try {
        return await startMockServer(answer, port);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EADDRINUSE" || Date.now() - start > 180_000) throw e;
      }
    }
  })();
  return {
    posts: (amount) => server.requests.filter((r) => r.method === "POST" && r.json?.amount_minor === amount),
    on: (amount, handler) => { handlers.set(amount, handler); },
    payment: (settlementId) => {
      const found = [...payments.values()].find((p) => p.reference === settlementId);
      assert.ok(found, `the provider knows no payment with reference ${settlementId}`);
      return found;
    },
    close: () => server.close(),
  };
}

let nextAmount = 10_000 + Math.floor(Math.random() * 1_000_000);
/** An amount that no other test in this file uses. */
export const uniqAmount = () => ++nextAmount;

export const eventBody = (type: string, p: Payment, changes: object = {}) =>
  JSON.stringify({ type, timestamp: new Date().toISOString(), data: { payment_id: p.id, reference: p.reference, amount_minor: p.amount_minor, currency: p.currency, ...changes } });

export const sendEvent = (body: string, { id, timestamp, secret = WEBHOOK_SECRETS[0]!, headers = {} }: { id?: string; timestamp?: number; secret?: string; headers?: Record<string, string> } = {}): Promise<ApiResponse> =>
  api.post("/webhooks/payments", { body, headers: { ...webhookHeaders(secret, body, { ...(id ? { id } : {}), ...(timestamp ? { timestamp } : {}) }), ...headers } });

// ---------- audit log ----------

export interface AuditEntry { seq: number; prev_hash: string; hash: string; record: string }
export interface AuditRecord { seq: number; group_id: string; at: string; actor_id: string | null; action: string; subject_id: string; details: Record<string, unknown> }

/** Reads the whole log and checks the chain, as an auditor would do it. */
export async function auditLog(who: Session, groupId: string): Promise<AuditRecord[]> {
  const entries = await collectPages<AuditEntry>(`/groups/${groupId}/audit-log?limit=100`, { token: who.token });
  let prev = "0".repeat(64);
  return entries.map((e, i) => {
    expectFields(e, "seq prev_hash hash record");
    assert.equal(e.seq, i + 1, "seq must count 1, 2, 3 … without gaps");
    assert.equal(e.prev_hash, prev, `entry ${e.seq} does not follow entry ${e.seq - 1}`);
    assert.equal(e.hash, createHash("sha256").update(`${prev}\n${e.record}`, "utf8").digest("hex"), `the hash of entry ${e.seq} is wrong`);
    prev = e.hash;
    const record = JSON.parse(e.record) as AuditRecord;
    expectFields(record, "seq group_id at actor_id action subject_id details");
    assert.deepEqual([record.seq, record.group_id], [e.seq, groupId]);
    return record;
  });
}

// ---------- exports ----------

export async function exportGroup(who: Session, groupId: string): Promise<Export> {
  const res = await api.post<Export>(`/groups/${groupId}/exports`, { token: who.token });
  expectStatus(res, 202);
  return res.body;
}
export async function exportState(who: Session, e: Export): Promise<Export> {
  const res = await api.get<Export>(`/groups/${e.group_id}/exports/${e.id}`, { token: who.token });
  expectStatus(res, 200);
  return res.body;
}
export const exportReady = (who: Session, e: Export, timeoutMs = 30_000) =>
  waitFor(async () => {
    const now = await exportState(who, e);
    assert.notEqual(now.status, "failed");
    return now.status === "ready" ? now : false;
  }, { timeoutMs, intervalMs: 200, what: `export ${e.id}. Is the worker running?` });

export const downloadUrl = (e: Export): string => {
  assert.ok(e.download_url, "a finished export needs a download_url");
  return new URL(e.download_url, config.baseUrl).href;
};

/** RFC 4180: quotes, doubled quotes, and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r" && text[i + 1] === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; }
    else {
      assert.ok(c !== "\n" && c !== "\r" && c !== '"', `invalid CSV near row ${rows.length + 1}: a quote or line break outside quotes`);
      field += c;
    }
  }
  assert.ok(!quoted && field === "" && row.length === 0, "the file must end with CRLF");
  return rows;
}

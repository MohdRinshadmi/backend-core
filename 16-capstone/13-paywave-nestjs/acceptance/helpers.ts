/** People with a wallet, an authenticator app and a passkey, and the bank behind PayWave. Every test makes its own data. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { createHash, generateKeyPairSync, randomBytes, randomInt, randomUUID, sign } from "node:crypto";
import { promisify } from "node:util";
import { api, collectPages, config, env, expectStatus, request, sleep, startMockServer, totp, uniq, uniqEmail, waitFor, type ApiResponse, type MockReply, type MockServer, type ReceivedRequest, type RequestOptions } from "../../tools/acceptance-kit.ts";

export interface Money { amount_minor: number; currency: "EUR" }
export interface Me { id: string; wallet_id: string; display_name: string; email: string; phone_masked: string; iban_masked: string | null; mfa: { totp: boolean; passkeys: number; recovery_codes_left: number }; created_at: string }
export interface Wallet { id: string; balance: Money; position: number; as_of: string }
export interface Party { type: "wallet" | "bank_account" | "bank"; display_name: string | null }
export interface Transfer { id: string; amount: Money; note: string | null; recipient: Party; status: "needs_confirmation" | "processing" | "completed" | "returned" | "cancelled"; confirmation: { methods: ("code" | "passkey")[]; expires_at: string } | null; created_at: string; completed_at: string | null }
export interface Entry { id: string; transfer_id: string | null; direction: "in" | "out"; amount: Money; balance_after: Money; other_party: Party; note: string | null; occurred_at: string }
export interface Deposit { id: string; bank_reference: string; settlement_id: string; wallet_id: string; amount: Money; created_at: string }
export interface TrialBalance { position: number; accounts: { wallets: number; bank: number; payouts_in_transit: number }; total: number }
export interface WalletCheck { wallet_id: string; position: number; events: number; snapshots: number; from_events: number; from_snapshot: number; from_projection: number }
export interface Projection { name: "balances" | "entries"; status: "live" | "rebuilding"; position: number; lag_seconds: number }
export interface Reconciliation { id: string; settlement_id: string; status: "running" | "done" | "failed"; failure: string | null; lines_total: number | null; lines_done: number; matched: number; differences: number; started_at: string; finished_at: string | null }
export interface Difference { id: string; kind: "missing_in_ledger" | "missing_at_bank" | "amount_differs" | "duplicate_at_bank"; bank_reference: string; type: "deposit" | "payout"; ledger_amount: Money | null; bank_amount: Money | null }

export const ME_FIELDS = "id wallet_id display_name email phone_masked iban_masked mfa created_at";
export const TRANSFER_FIELDS = "id amount note recipient status confirmation created_at completed_at";
export const ENTRY_FIELDS = "id transfer_id direction amount balance_after other_party note occurred_at";
/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }
/** Status and code, for example "409 insufficient_funds". */
export const answer = (res: ApiResponse<any>): string => (res.status < 400 ? String(res.status) : `${res.status} ${res.body?.code ?? "without a code"}`);
export const EUR = (amount_minor: number): Money => ({ amount_minor, currency: "EUR" });
export const STEP_UP = Number(env("STEP_UP_ABOVE_MINOR", "50000"));

// ---------- a passkey ----------

const sha256 = (d: Buffer | string) => createHash("sha256").update(d).digest();
/** As much CBOR as a passkey needs: integers, bytes, texts and maps. */
function cbor(v: number | string | Buffer | Map<number | string, any>): Buffer {
  const head = (major: number, n: number) => (n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]));
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === "string") return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
}
export const ORIGIN = env("WEBAUTHN_ORIGIN", new URL(config.baseUrl).origin);
/** A phone or a security key, as WebAuthn sees it. */
export class Passkey {
  readonly id = randomBytes(32);
  #keys = generateKeyPairSync("ec", { namedCurve: "P-256" });
  #counter = 0;
  constructor(readonly origin = ORIGIN, readonly rpId = new URL(ORIGIN).hostname) {}
  #client = (type: string, challenge: string) => Buffer.from(JSON.stringify({ type, challenge, origin: this.origin, crossOrigin: false }));
  /** Flags: somebody is there (1), it is the owner (4), and here is a new key (64). */
  #auth(flags: number, more = Buffer.alloc(0)): Buffer { const n = Buffer.alloc(4); n.writeUInt32BE(++this.#counter); return Buffer.concat([sha256(this.rpId), Buffer.from([flags]), n, more]); }
  /** Answers to PublicKeyCredentialCreationOptionsJSON. */
  create(options: { challenge: string }) {
    const jwk = this.#keys.publicKey.export({ format: "jwk" });
    const cose = cbor(new Map<number, any>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x!, "base64url")], [-3, Buffer.from(jwk.y!, "base64url")]]));
    const attested = Buffer.concat([Buffer.alloc(16), Buffer.from([0, this.id.length]), this.id, cose]);
    const attestation = cbor(new Map<string, any>([["fmt", "none"], ["attStmt", new Map()], ["authData", this.#auth(1 | 4 | 64, attested)]]));
    const id = this.id.toString("base64url");
    return { id, rawId: id, type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: this.#client("webauthn.create", options.challenge).toString("base64url"), attestationObject: attestation.toString("base64url") } };
  }
  /** Answers to PublicKeyCredentialRequestOptionsJSON. */
  get(options: { challenge: string }, { verified = true } = {}) {
    const [client, auth] = [this.#client("webauthn.get", options.challenge), this.#auth(verified ? 5 : 1)];
    const id = this.id.toString("base64url");
    return { id, rawId: id, type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: client.toString("base64url"), authenticatorData: auth.toString("base64url"), signature: sign("sha256", Buffer.concat([auth, sha256(client)]), this.#keys.privateKey).toString("base64url") } };
  }
}

// ---------- people ----------

export const PASSWORD = "correct horse battery";
export const newPhone = () => `+4915${randomInt(1_000_000_000, 9_999_999_999)}`;
/** A German IBAN with right check digits. */
export function newIban(): string {
  const account = String(randomInt(1e9, 9e9)).padStart(18, "5");
  return `DE${String(98n - (BigInt(`${account}131400`) % 97n)).padStart(2, "0")}${account}`;
}
export const accountInput = (fields: object = {}) => ({ email: uniqEmail("wallet"), password: PASSWORD, display_name: "Pat Person", phone: newPhone(), ...fields });
export interface Send { recipient: object; amount: Money; note?: string }
export class Person {
  token = "";
  me!: Me;
  secret = "";
  recovery: string[] = [];
  /** The position of the last write. Reading with it shows at least this write. */
  position = 0;
  constructor(readonly input: ReturnType<typeof accountInput>) {}
  send = <T = any>(method: string, path: string, opts: RequestOptions = {}) => request<T>(method, path, { token: this.token, timeoutMs: 20_000, ...opts });
  get = <T = any>(path: string) => this.send<T>("GET", path);
  /** Sees everything that this person has written before. */
  read = async <T = any>(path: string): Promise<T> => ok(await this.send<T>("GET", path, { headers: { "min-ledger-position": String(this.position) } }));
  post = <T = any>(path: string, json: unknown = {}, opts: RequestOptions = {}) => this.send<T>("POST", path, { json, ...opts });
  put = <T = any>(path: string, json: unknown) => this.send<T>("PUT", path, { json });
  all = <T>(path: string): Promise<T[]> => collectPages<T>(path, { token: this.token, headers: { "min-ledger-position": String(this.position) } });
  async login(): Promise<void> { this.token = ok(await api.post<{ access_token: string }>("/auth/login", { json: { email: this.input.email, password: this.input.password } })).access_token; }
  balance = async (): Promise<number> => (await this.read<Wallet>("/wallet")).balance.amount_minor;
  /** Codes of the app work once every 30 seconds, so tests that need many codes use the recovery codes. */
  code(): string { const c = this.recovery.pop(); assert.ok(c, "this test has used up its ten recovery codes"); return c; }
  async enroll(): Promise<this> {
    this.secret = ok(await this.post<{ secret: string }>("/me/totp", { password: PASSWORD })).secret;
    this.recovery = [...ok(await this.post<{ recovery_codes: string[] }>("/me/totp/confirm", { code: totp(this.secret) })).recovery_codes];
    return this;
  }
  async addPasskey(key = new Passkey()): Promise<Passkey> {
    const options = ok(await this.post("/me/passkeys/options", { password: PASSWORD, code: this.code() }));
    expectStatus(await this.post("/me/passkeys", { name: "Phone", credential: key.create(options) }), 201);
    return key;
  }
  /** Sends money. Gives the answer, whatever it is, and remembers the position. */
  async pay(to: Person | object, amount_minor: number, more: { note?: string; key?: string } = {}): Promise<ApiResponse<Transfer>> {
    const recipient = to instanceof Person ? { type: "wallet", wallet_id: to.me.wallet_id } : to;
    return this.#written(await this.post<Transfer>("/transfers", { recipient, amount: EUR(amount_minor), ...(more.note === undefined ? {} : { note: more.note }) }, { idempotencyKey: more.key ?? randomUUID() }));
  }
  confirm = async (id: string, input: object): Promise<ApiResponse<Transfer>> => this.#written(await this.post<Transfer>(`/transfers/${id}/confirmation`, input));
  #written<T>(res: ApiResponse<T>): ApiResponse<T> { this.position = Math.max(this.position, Number(res.headers.get("ledger-position") ?? 0)); return res; }
}
export async function newPerson(fields: object = {}): Promise<Person> {
  const p = new Person(accountInput(fields));
  const me = ok(await api.post<Me>("/accounts", { json: p.input, timeoutMs: 20_000 }), 201);
  p.me = me;
  await p.login();
  return p;
}
/** Several people. Hashing passwords is slow on purpose, so only a few at the same time. */
export const newPeople = (n: number, fields?: object): Promise<Person[]> => inGroups(Array.from({ length: n }), 4, () => newPerson(fields));
export async function richPerson(amount_minor: number, fields?: object): Promise<Person> { const p = await newPerson(fields); await deposit(p, amount_minor); return p; }

// ---------- the bank ----------

const BANK_KEY = env("BANK_KEY", "only-for-the-acceptance-bank");
const OPERATOR_KEY = env("OPERATOR_KEY", "only-for-acceptance-tests");
export const operator = {
  get: <T = any>(path: string) => api.get<T>(`/operations${path}`, { apiKey: OPERATOR_KEY, timeoutMs: 30_000 }),
  post: <T = any>(path: string, json?: unknown) => api.post<T>(`/operations${path}`, { apiKey: OPERATOR_KEY, ...(json === undefined ? {} : { json }) }),
};
export const depositInput = (p: Person, amount_minor: number, fields: object = {}) => ({ bank_reference: uniq("in"), settlement_id: uniq("day"), wallet_id: p.me.wallet_id, amount: EUR(amount_minor), ...fields });
export const sendDeposit = (input: object) => api.post<Deposit>("/bank/deposits", { apiKey: BANK_KEY, json: input, timeoutMs: 20_000 });
export async function deposit(p: Person, amount_minor: number, fields?: object): Promise<Deposit> {
  const res = await sendDeposit(depositInput(p, amount_minor, fields));
  expectStatus(res, 201);
  p.position = Math.max(p.position, Number(res.headers.get("ledger-position")));
  return res.body;
}
/** The books must agree in every single answer. */
export async function books(): Promise<TrialBalance> {
  const b = ok(await operator.get<TrialBalance>("/ledger"));
  assert.equal(b.accounts.wallets + b.accounts.bank + b.accounts.payouts_in_transit, 0, `the books do not agree: ${JSON.stringify(b)}`);
  assert.equal(b.total, 0);
  return b;
}
export async function check(p: Person): Promise<WalletCheck> {
  const c = await waitFor(async () => { const x = ok(await operator.get<WalletCheck>(`/wallets/${p.me.wallet_id}/check`)); return x.from_projection === x.from_events && x; }, { timeoutMs: 10_000, what: `events and projection of ${p.me.wallet_id} to agree` });
  assert.equal(c.from_snapshot, c.from_events, JSON.stringify(c));
  return c;
}
export type Mood = "ok" | "refuse" | "error" | "silent" | "takes_and_drops";
export interface Line { type: "deposit" | "payout"; reference: string; amount_minor: number }
/** FakeBank, with moods for each payout and each file. */
export class FakeBank {
  /** Payouts that the bank has really made, by idempotency key. */
  payouts = new Map<string, { reference: string; iban: string; account_holder: string; amount_minor: number; settlement_id: string }>();
  attempts: { key: string; reference: string; at: number }[] = [];
  downloads: { settlement: string; at: number }[] = [];
  /** By amount, because the test knows the amount before the transfer has an ID. */
  payoutMood = new Map<number, (n: number) => Mood>();
  files = new Map<string, (n: number) => MockReply>();
  readonly settlement = uniq("day");
  private constructor(readonly server: MockServer) {}
  static async start(): Promise<FakeBank> {
    const bank = new FakeBank(await startMockServer(undefined, Number(env("BANK_PORT", "18113"))));
    bank.server.reply((req) => bank.#answer(req));
    return bank;
  }
  close = () => this.server.close();
  /** Puts a closed settlement on the shelf. */
  file(settlement: string, lines: Line[]): void { this.files.set(settlement, () => ({ body: csv(lines), headers: { "content-type": "text/csv; charset=utf-8" } })); }
  #answer(req: ReceivedRequest): MockReply {
    if (req.headers.authorization !== `Bearer ${env("BANK_API_KEY", "fakebank-test-key")}`) return { status: 401, json: { error: "wrong BANK_API_KEY" } };
    if (req.method === "POST" && req.path === "/v1/payouts") {
      const [key, b] = [String(req.headers["idempotency-key"] ?? ""), req.json];
      if (!key) return { status: 400, json: { error: "Idempotency-Key is missing" } };
      this.attempts.push({ key, reference: b.reference, at: Date.now() });
      const mood = this.payoutMood.get(b.amount_minor)?.(this.attempts.filter((a) => a.reference === b.reference).length) ?? "ok";
      if (mood === "refuse") return { status: 422, json: { error: "this account is closed" } };
      if (mood === "error") return { status: 500, json: { error: "bad day" } };
      if (mood === "silent") return { delayMs: 5_000, destroy: true };
      if (!this.payouts.has(key)) this.payouts.set(key, { reference: b.reference, iban: b.iban, account_holder: b.account_holder, amount_minor: b.amount_minor, settlement_id: this.settlement });
      return mood === "takes_and_drops" ? { destroy: true } : { status: 201, json: { reference: b.reference, settlement_id: this.settlement } };
    }
    const settlement = /^\/v1\/settlements\/([^/?]+)$/.exec(req.path)?.[1];
    if (req.method !== "GET" || !settlement) return { status: 404, json: { error: "unknown" } };
    this.downloads.push({ settlement, at: Date.now() });
    return this.files.get(settlement)?.(this.downloads.filter((d) => d.settlement === settlement).length) ?? { status: 404, json: { error: "no such settlement" } };
  }
}
export const csv = (lines: Line[], end = `end,${lines.length},${lines.reduce((s, l) => s + l.amount_minor, 0)},EUR\n`): string =>
  `type,reference,amount_minor,currency\n${lines.map((l) => `${l.type},${l.reference},${l.amount_minor},EUR\n`).join("")}${end}`;

// ---------- commands and numbers ----------

export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}
const run = promisify(exec);
/** Runs one of the optional commands, for example KEY_ROTATE_CMD. */
export const command = (name: string): string | undefined => process.env[name]?.trim() || undefined;
export async function runCommand(cmd: string, timeoutMs = 180_000, more: Record<string, string> = {}): Promise<string> { return (await run(cmd, { timeout: timeoutMs, maxBuffer: 1 << 30, env: { ...process.env, ...more } })).stdout; }
export interface Outcome { status: string; ms: number; body?: any }
/** Sends requests at a steady rate until stop() is called. Requests do not wait for each other. */
export function steadyLoad(perSecond: number, send: () => Promise<ApiResponse>): { stop(): Promise<Outcome[]> } {
  const calls: Promise<Outcome>[] = [];
  const started = performance.now();
  const one = async (): Promise<Outcome> => {
    const from = performance.now();
    try { const r = await send(); return { status: answer(r), ms: r.ms, body: r.body }; } catch (e) { return { status: `network error: ${(e as Error).message}`, ms: performance.now() - from }; }
  };
  const timer = setInterval(() => { while (calls.length < ((performance.now() - started) / 1000) * perSecond) calls.push(one()); }, 10);
  return { stop: () => { clearInterval(timer); return Promise.all(calls); } };
}
export function tally(list: { status: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { status } of list) out[status] = (out[status] ?? 0) + 1;
  return out;
}
export const answers = (list: ApiResponse<any>[]) => tally(list.map((r) => ({ status: answer(r) })));
export async function inGroups<T, R>(items: T[], size: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map((x, n) => fn(x, i + n)))));
  return out;
}
export { sleep };

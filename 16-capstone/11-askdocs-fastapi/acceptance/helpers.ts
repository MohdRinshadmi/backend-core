/** Creates people in Keycloak, and spaces, documents and wikis for AskDocs. Every test makes its own data. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { api, collectPages, env, expectStatus, request, sleep, startMockServer, uniq, uniqEmail, waitFor, type ApiResponse, type MockReply, type MockServer, type ReceivedRequest, type RequestOptions } from "../../tools/acceptance-kit.ts";

export interface Me { id: string; email: string; display_name: string; groups: { id: string; name: string }[] }
export interface Group { id: string; name: string; created_at: string }
export interface Space { id: string; name: string; role: "owner" | "editor" | "reader"; created_at: string }
export interface Grant { type: "user" | "group" | "everyone"; id?: string; role: "reader" | "editor" }
export interface Readers { restricted: boolean; readers: { type: "user" | "group"; id: string }[] }
export interface DocumentInput { title: string; format: "markdown" | "html" | "text"; content: string }
export interface Doc { id: string; space_id: string; title: string; format: string; version: number; searchable_version: number | null; status: "processing" | "searchable" | "failed"; failure: { code: string; message: string } | null; restricted: boolean; source: { source_id: string; page_id: string; url: string } | null; created_at: string; updated_at: string }
export interface Source { id: string; space_id: string; name: string; url: string; created_at: string }
export interface Sync { id: string; source_id: string; status: "running" | "done" | "done_with_errors" | "failed"; failure: { code: string; message: string } | null; created: number; updated: number; unchanged: number; deleted: number; failed: number; started_at: string; finished_at: string | null }
export interface SearchHit { document_id: string; space_id: string; title: string; version: number; passage: { heading: string | null; text: string }; score: number }
export interface SearchResult { mode: string; degraded: boolean; results: SearchHit[] }
export interface DeadLetter { id: string; sync_id: string; page_id: string; url: string; attempts: number; error: string; died_at: string; replayed_at: string | null }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const DOCUMENT_FIELDS = "id space_id title format version searchable_version status failure restricted source created_at updated_at";
export const SYNC_FIELDS = "id source_id status failure created updated unchanged deleted failed started_at finished_at";
export const HIT_FIELDS = "document_id space_id title version passage score";

/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }

// ---------- Keycloak ----------

export const KEYCLOAK_URL = env("KEYCLOAK_URL", "http://localhost:8180").replace(/\/+$/, "");
const REALM = env("KEYCLOAK_REALM", "askdocs");
const PASSWORD = "correct horse battery";
const SECRET = "only-for-acceptance-tests";
export type ClientId = "askdocs-tests" | "askdocs-tests-short" | "askdocs-tests-other-audience";
interface Tokens { access_token: string; expires_in: number }

async function tokenRequest(realm: string, form: Record<string, string>): Promise<Tokens> {
  const res = await request<Tokens>("POST", `${KEYCLOAK_URL}/realms/${realm}/protocol/openid-connect/token`, {
    body: new URLSearchParams(form).toString(), headers: { "content-type": "application/x-www-form-urlencoded" }, timeoutMs: 20_000,
  });
  assert.equal(res.status, 200, `Keycloak gave no token for ${form.username ?? form.client_id} in the realm ${realm}: ${res.status} ${res.text.slice(0, 300)}`);
  return res.body;
}
let admin: { token: string; until: number } | undefined;
async function keycloak(method: string, path: string, json: unknown, ...allowed: number[]): Promise<ApiResponse> {
  if (!admin || Date.now() > admin.until) {
    const t = await tokenRequest("master", { grant_type: "password", client_id: "admin-cli", username: env("KEYCLOAK_ADMIN", "admin"), password: env("KEYCLOAK_ADMIN_PASSWORD", "admin") });
    admin = { token: t.access_token, until: Date.now() + (t.expires_in - 20) * 1000 };
  }
  const res = await request(method, `${KEYCLOAK_URL}/admin/realms/${REALM}${path}`, { token: admin.token, timeoutMs: 20_000, json });
  assert.ok(allowed.includes(res.status), `Keycloak: ${method} ${path} gave ${res.status} ${res.text.slice(0, 300)}`);
  return res;
}
/** The tests bring their own clients, so your realm needs none for them. 409 means that an earlier run has created it. */
let prepared: Promise<void> | undefined;
function prepareKeycloak(): Promise<void> {
  prepared ??= (async () => {
    try {
      const res = await request("GET", `${KEYCLOAK_URL}/realms/${REALM}/.well-known/openid-configuration`, { timeoutMs: 10_000 });
      assert.equal(res.status, 200, `the realm ${REALM} does not exist`);
    } catch (e) { throw new Error(`Cannot use Keycloak at ${KEYCLOAK_URL}. Start it and set KEYCLOAK_URL. (${(e as Error).message})`); }
    const audience = (value: string) => ({ name: "audience", protocol: "openid-connect", protocolMapper: "oidc-audience-mapper", config: { "included.custom.audience": value, "access.token.claim": "true" } });
    const client = (clientId: ClientId, more: object) => keycloak("POST", "/clients", { clientId, enabled: true, publicClient: false, secret: SECRET, standardFlowEnabled: false, directAccessGrantsEnabled: true, ...more }, 201, 409);
    await client("askdocs-tests", { protocolMappers: [audience(env("OIDC_AUDIENCE", "askdocs-api"))] });
    await client("askdocs-tests-short", { protocolMappers: [audience(env("OIDC_AUDIENCE", "askdocs-api"))], attributes: { "access.token.lifespan": "1" } });
    await client("askdocs-tests-other-audience", { protocolMappers: [audience("askdocs-embedder")] });
  })();
  return prepared;
}
export const tokensOf = (email: string, client: ClientId = "askdocs-tests"): Promise<Tokens> =>
  tokenRequest(REALM, { grant_type: "password", client_id: client, client_secret: SECRET, username: email, password: PASSWORD, scope: "openid" });

export class Person {
  #tokens?: { access: string; until: number };
  id = "";
  constructor(readonly email: string) {}
  /** Gets a new token before the old one ends, because some tests take minutes. */
  async token(): Promise<string> {
    if (!this.#tokens || Date.now() > this.#tokens.until) {
      const t = await tokensOf(this.email);
      this.#tokens = { access: t.access_token, until: Date.now() + Math.max(t.expires_in * 1000 - 60_000, 1000) };
    }
    return this.#tokens.access;
  }
  async send<T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> { return request<T>(method, path, { token: await this.token(), ...opts }); }
  get = <T = any>(path: string) => this.send<T>("GET", path);
  post = <T = any>(path: string, json: unknown = {}, opts?: RequestOptions) => this.send<T>("POST", path, { json, ...opts });
  put = <T = any>(path: string, json?: unknown) => this.send<T>("PUT", path, json === undefined ? {} : { json });
  delete = (path: string) => this.send("DELETE", path);
  all = async <T>(path: string): Promise<T[]> => collectPages<T>(path, { token: await this.token() });
  search = (query: string, more: object = {}) => this.post<SearchResult>("/search", { query, ...more });
  /** Titles of the results, best first. */
  finds = async (query: string, more: object = {}): Promise<string[]> => ok(await this.search(query, more)).results.map((r) => r.title);
}
export async function newPerson(name = "Pat Person"): Promise<Person> {
  await prepareKeycloak();
  const email = uniqEmail("person");
  const [firstName, lastName] = name.split(" ");
  await keycloak("POST", "/users", { username: email, email, emailVerified: true, enabled: true, firstName, lastName, credentials: [{ type: "password", value: PASSWORD, temporary: false }] }, 201);
  const p = new Person(email);
  p.id = ok(await p.get<Me>("/me")).id;
  return p;
}

// ---------- spaces and documents ----------

export const newSpace = async (owner: Person): Promise<Space> => ok(await owner.post<Space>("/spaces", { name: uniq("Space") }), 201);
export const grant = async (owner: Person, spaceId: string, ...grants: Grant[]): Promise<void> => { ok(await owner.put(`/spaces/${spaceId}/grants`, { grants })); };
export async function newGroup(owner: Person, ...members: Person[]): Promise<Group> {
  const g = ok(await owner.post<Group>("/groups", { name: uniq("Group") }), 201);
  for (const m of members) expectStatus(await owner.put(`/groups/${g.id}/members/${m.id}`), 204);
  return g;
}
export const documentInput = (fields: Partial<DocumentInput> = {}): DocumentInput => ({ title: uniq("Document"), format: "markdown", content: "Nothing special.", ...fields });
export const addDocument = async (p: Person, spaceId: string, fields: Partial<DocumentInput> = {}): Promise<Doc> => ok(await p.post<Doc>(`/spaces/${spaceId}/documents`, documentInput(fields)), 202);
export const getDocument = async (p: Person, id: string): Promise<Doc> => ok(await p.get<Doc>(`/documents/${id}`));
/** Waits until search knows the newest version. The contract allows 5 seconds for one document. */
export const searchable = (p: Person, id: string, timeoutMs = 15_000): Promise<Doc> =>
  waitFor(async () => { const d = await getDocument(p, id); assert.notEqual(d.status, "failed", JSON.stringify(d.failure)); return d.status === "searchable" && d; }, { timeoutMs, what: `document ${id} to be searchable. Are the worker, Debezium and the indexer running?` });
export async function addSearchable(p: Person, spaceId: string, ...inputs: Partial<DocumentInput>[]): Promise<Doc[]> {
  const docs = await inGroups(inputs, 8, (i) => addDocument(p, spaceId, i));
  return Promise.all(docs.map((d) => searchable(p, d.id, 15_000 + inputs.length * 500)));
}
/** Runs the work in small groups, so that preparing data is not a load test. */
export async function inGroups<T, R>(items: T[], size: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map((x, k) => fn(x, i + k)))));
  return out;
}

// ---------- a wiki ----------

export interface Page { id: string; title: string; updated_at: string; body: string; type?: string }
/** A wiki that the tests can change and break. */
export class Wiki {
  pages = new Map<string, Page>();
  pageSize = 100;
  /** Answers instead of the wiki, if it returns something. */
  fault: (path: string, n: number) => MockReply | undefined = () => undefined;
  busiest = 0;
  #open = 0;
  #counts = new Map<string, number>();
  private constructor(readonly server: MockServer) {}
  static async start(): Promise<Wiki> {
    const server = await startMockServer();
    const wiki = new Wiki(server);
    server.reply((req) => wiki.#answer(req));
    return wiki;
  }
  get url(): string { return `${this.server.url}/feed`; }
  set(id: string, body: string, title = `Page ${id}`): void { this.pages.set(id, { id, title, body, updated_at: new Date().toISOString() }); }
  /** How often a page or the feed was asked for. */
  asked = (path: string): number => this.#counts.get(path) ?? 0;
  async #answer(req: ReceivedRequest): Promise<MockReply> {
    const url = new URL(req.path, "http://wiki");
    const n = this.asked(url.pathname) + 1;
    this.#counts.set(url.pathname, n);
    this.busiest = Math.max(this.busiest, ++this.#open);
    try {
      await sleep(20);
      const broken = this.fault(url.pathname + url.search, n);
      if (broken) return broken;
      if (url.pathname === "/feed") {
        const [from, list] = [Number(url.searchParams.get("from") ?? 0), [...this.pages.values()]];
        const more = from + this.pageSize < list.length;
        return { json: { pages: list.slice(from, from + this.pageSize).map(({ id, title, updated_at }) => ({ id, title, updated_at, url: `${this.server.url}/pages/${id}` })), next: more ? `${this.url}?from=${from + this.pageSize}` : null } };
      }
      const page = this.pages.get(url.pathname.slice("/pages/".length));
      return page ? { body: page.body, headers: { "content-type": page.type ?? "text/markdown; charset=utf-8" } } : { status: 404 };
    } finally { this.#open--; }
  }
}
export const newSource = async (owner: Person, spaceId: string, url: string): Promise<Source> => ok(await owner.post<Source>(`/spaces/${spaceId}/sources`, { name: "Wiki", url }), 201);
export async function sync(owner: Person, sourceId: string, body: object = {}, timeoutMs = 60_000): Promise<Sync> {
  const { id } = ok(await owner.post<Sync>(`/sources/${sourceId}/syncs`, body), 202);
  return waitFor(async () => { const s = ok(await owner.get<Sync>(`/syncs/${id}`)); return s.status !== "running" && s; }, { timeoutMs, intervalMs: 200, what: `sync ${id} to end. Is the worker running?` });
}
export const counts = (s: Sync) => ({ created: s.created, updated: s.updated, unchanged: s.unchanged, deleted: s.deleted, failed: s.failed });

// ---------- operators, commands, numbers ----------

const OPERATOR_KEY = env("OPERATOR_KEY", "only-for-acceptance-tests");
export const operator = {
  get: <T = any>(path: string) => api.get<T>(`/operations${path}`, { apiKey: OPERATOR_KEY }),
  post: <T = any>(path: string) => api.post<T>(`/operations${path}`, { apiKey: OPERATOR_KEY }),
};
export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}
const run = promisify(exec);
/** Runs one of the optional commands, for example EMBEDDER_STOP_CMD. */
export const command = (name: string): string | undefined => process.env[name]?.trim() || undefined;
export async function runCommand(cmd: string, timeoutMs = 180_000): Promise<void> { await run(cmd, { timeout: timeoutMs }); }

/** Sends requests at a steady rate until stop() is called. Requests do not wait for each other. */
export function steadyLoad(perSecond: number, send: () => Promise<ApiResponse>): { stop(): Promise<{ status: string; ms: number }[]> } {
  const calls: Promise<{ status: string; ms: number }>[] = [];
  const timer = setInterval(() => {
    const started = performance.now();
    calls.push(send().then((r) => ({ status: String(r.status), ms: r.ms }), (e: Error) => ({ status: `network error: ${e.message}`, ms: performance.now() - started })));
  }, 1000 / perSecond);
  return { stop: () => { clearInterval(timer); return Promise.all(calls); } };
}
export function tally(list: { status: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { status } of list) out[status] = (out[status] ?? 0) + 1;
  return out;
}

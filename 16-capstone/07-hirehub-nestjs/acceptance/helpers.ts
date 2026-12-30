/** Creates people in Keycloak and companies, jobs and applications in HireHub. Every test makes its own data. */
import assert from "node:assert/strict";
import { api, collectPages, env, expectStatus, request, uniq, uniqEmail, waitFor, type ApiResponse, type RequestOptions } from "../../tools/acceptance-kit.ts";

export interface Money { amount_minor: number; currency: string }
export interface Range { min_minor: number; max_minor: number; currency: string }
export type Role = "company_admin" | "recruiter" | "viewer";
export interface Me { id: string; display_name: string; email: string | null; email_verified: boolean; memberships: { company: Company; role: Role; departments: string[] }[]; created_at: string }
export interface Company { id: string; name: string; created_at?: string }
export interface Job {
  id: string; company: { id: string; name: string }; title: string; description: string; department: string; skills: string[]; location: { city: string; country: string } | null;
  remote: string; employment_type: string; salary: Money | null; salary_range?: Range | null; status: "draft" | "published" | "closed"; version: number;
  created_at: string; published_at: string | null; closed_at: string | null;
}
export type Status = "submitted" | "in_review" | "interview" | "offer" | "hired" | "rejected" | "withdrawn";
export interface Application { id: string; job: { id: string; title: string }; candidate: { id: string; display_name: string }; status: Status; cover_letter: string; salary_expectation?: Money | null; created_at: string; updated_at: string }
export interface Notification { id: string; type: string; application_id: string; job: { id: string; title: string }; status: Status; created_at: string }
export interface Facet { value: string; count: number }
export interface SearchPage { data: Job[]; facets: { remote: Facet[]; employment_type: Facet[]; skills: Facet[] }; total: number; total_is_exact: boolean; next_cursor: string | null }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string, optional = ""): void {
  const may = new Set(optional.split(" "));
  assert.deepEqual(Object.keys(value as object).filter((k) => !may.has(k)).sort(), fields.split(" ").sort());
}
export const ME_FIELDS = "id display_name email email_verified memberships created_at";
/** `salary_range` is there from milestone M7 on. */
export const JOB_FIELDS = "id company title description department skills location remote employment_type salary status version created_at published_at closed_at";
export const APPLICATION_FIELDS = "id job candidate status cover_letter salary_expectation created_at updated_at";
export const NOTIFICATION_FIELDS = "id type application_id job status created_at";
export const SEARCH_FIELDS = "data facets total total_is_exact next_cursor";

// ---------- Keycloak ----------

export const KEYCLOAK_URL = env("KEYCLOAK_URL", "http://localhost:8180").replace(/\/+$/, "");
export const REALM = env("KEYCLOAK_REALM", "hirehub");
export const AUDIENCE = env("OIDC_AUDIENCE", "hirehub-api");
const PASSWORD = "correct horse battery";
const SECRET = "only-for-acceptance-tests";
export type ClientId = "hirehub-tests" | "hirehub-tests-short" | "hirehub-tests-other-audience" | "hirehub-tests-backoffice";
export interface Tokens { access_token: string; id_token?: string; expires_in: number }

async function tokenRequest(realm: string, form: Record<string, string>): Promise<Tokens> {
  const res = await request<Tokens>("POST", `${KEYCLOAK_URL}/realms/${realm}/protocol/openid-connect/token`, {
    body: new URLSearchParams(form).toString(), headers: { "content-type": "application/x-www-form-urlencoded" }, timeoutMs: 20_000,
  });
  assert.equal(res.status, 200, `Keycloak gave no token for ${form.username ?? form.client_id} in the realm ${realm}: ${res.status} ${res.text.slice(0, 300)}`);
  return res.body;
}
let admin: { token: string; until: number } | undefined;
export async function adminToken(): Promise<string> {
  if (!admin || Date.now() > admin.until) {
    const t = await tokenRequest("master", { grant_type: "password", client_id: "admin-cli", username: env("KEYCLOAK_ADMIN", "admin"), password: env("KEYCLOAK_ADMIN_PASSWORD", "admin") });
    admin = { token: t.access_token, until: Date.now() + (t.expires_in - 20) * 1000 };
  }
  return admin.token;
}
/** The admin API of Keycloak, below /admin/realms/{realm}. */
export async function keycloak<T = any>(method: string, path: string, json?: unknown, ...allowed: number[]): Promise<ApiResponse<T>> {
  const res = await request<T>(method, `${KEYCLOAK_URL}/admin/realms/${REALM}${path}`, { token: await adminToken(), timeoutMs: 20_000, ...(json === undefined ? {} : { json }) });
  assert.ok((allowed.length ? allowed : [200, 201, 204]).includes(res.status), `Keycloak: ${method} ${path} gave ${res.status} ${res.text.slice(0, 300)}`);
  return res;
}

/** The tests bring their own clients, so your realm needs none for them. 409 means that an earlier run has created it. */
let prepared: Promise<void> | undefined;
export function prepareKeycloak(): Promise<void> {
  prepared ??= (async () => {
    try {
      await request("GET", `${KEYCLOAK_URL}/realms/${REALM}/.well-known/openid-configuration`, { timeoutMs: 10_000 }).then((r) => assert.equal(r.status, 200, `the realm ${REALM} does not exist`));
    } catch (e) {
      throw new Error(`Cannot use Keycloak at ${KEYCLOAK_URL}. Start it and set KEYCLOAK_URL. (${(e as Error).message})`);
    }
    await keycloak("POST", "/client-scopes", { name: "companies:write", protocol: "openid-connect", attributes: { "include.in.token.scope": "true" } }, 201, 409);
    // The audience also goes into the ID token, so that the service cannot tell the two apart by `aud`.
    const audience = { name: "audience", protocol: "openid-connect", protocolMapper: "oidc-audience-mapper", config: { "included.custom.audience": AUDIENCE, "access.token.claim": "true", "id.token.claim": "true" } };
    const client = (clientId: ClientId, more: object) =>
      keycloak("POST", "/clients", { clientId, enabled: true, publicClient: false, secret: SECRET, standardFlowEnabled: false, directAccessGrantsEnabled: true, ...more }, 201, 409);
    await client("hirehub-tests", { protocolMappers: [audience] });
    await client("hirehub-tests-short", { protocolMappers: [audience], attributes: { "access.token.lifespan": "1" } });
    await client("hirehub-tests-other-audience", {});
    await client("hirehub-tests-backoffice", { protocolMappers: [audience], directAccessGrantsEnabled: false, serviceAccountsEnabled: true, defaultClientScopes: ["companies:write"] });
  })();
  return prepared;
}

export async function newKeycloakUser(email = uniqEmail("person"), emailVerified = true, name = "Pat Person"): Promise<string> {
  await prepareKeycloak();
  const [firstName, ...rest] = name.split(" ");
  const res = await keycloak("POST", "/users", { username: email, email, emailVerified, enabled: true, firstName, lastName: rest.join(" "), credentials: [{ type: "password", value: PASSWORD, temporary: false }] }, 201);
  return res.headers.get("location")!.split("/").at(-1)!;
}
export const userTokens = (email: string, client: ClientId = "hirehub-tests"): Promise<Tokens> =>
  tokenRequest(REALM, { grant_type: "password", client_id: client, client_secret: SECRET, username: email, password: PASSWORD, scope: "openid" });
export const programTokens = async (): Promise<Tokens> => { await prepareKeycloak(); return tokenRequest(REALM, { grant_type: "client_credentials", client_id: "hirehub-tests-backoffice", client_secret: SECRET }); };

// ---------- callers ----------

/** Somebody with a token. Gets a new one before the old one ends, because some tests take minutes. */
export class Caller {
  #tokens?: { access: string; until: number };
  constructor(readonly fetchTokens: () => Promise<Tokens>) {}
  async token(): Promise<string> {
    if (!this.#tokens || Date.now() > this.#tokens.until) {
      const t = await this.fetchTokens();
      this.#tokens = { access: t.access_token, until: Date.now() + Math.max(t.expires_in * 1000 - 60_000, 1000) };
    }
    return this.#tokens.access;
  }
  async send<T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> { return request<T>(method, path, { token: await this.token(), ...opts }); }
  get = <T = any>(path: string, opts?: RequestOptions) => this.send<T>("GET", path, opts);
  post = <T = any>(path: string, json?: unknown, opts?: RequestOptions) => this.send<T>("POST", path, { ...(json === undefined ? {} : { json }), ...opts });
  put = <T = any>(path: string, json: unknown) => this.send<T>("PUT", path, { json });
  patch = <T = any>(path: string, json: unknown) => this.send<T>("PATCH", path, { json });
  delete = (path: string) => this.send("DELETE", path);
  async all<T>(path: string): Promise<T[]> { return collectPages<T>(path, { token: await this.token() }); }
}
export class Person extends Caller {
  id = "";
  constructor(readonly email: string, readonly subject: string) { super(() => userTokens(email)); }
  async me(): Promise<Me> {
    const res = await this.get<Me>("/me");
    expectStatus(res, 200);
    return res.body;
  }
}
export async function newPerson({ email = uniqEmail("person"), verified = true, name = "Pat Person" } = {}): Promise<Person> {
  const p = new Person(email, await newKeycloakUser(email, verified, name));
  p.id = (await p.me()).id;
  return p;
}
export const people = (n: number): Promise<Person[]> => Promise.all(Array.from({ length: n }, () => newPerson()));
export const backOffice = new Caller(programTokens);

// ---------- companies and jobs ----------

export interface Team { company: Company; admin: Person }
export async function newTeam(): Promise<Team> {
  const admin = await newPerson({ name: "Ada Admin" });
  const res = await backOffice.post<Company>("/companies", { name: uniq("Company"), admin_user_id: admin.id });
  expectStatus(res, 201);
  return { company: res.body, admin };
}
export async function addMember(t: Team, role: Role, departments: string[], person?: Person): Promise<Person> {
  const p = person ?? (await newPerson({ name: `${role} person` }));
  expectStatus(await t.admin.put(`/companies/${t.company.id}/members/${p.id}`, { role, departments }), 200);
  return p;
}
export const jobInput = (fields: object = {}) => ({
  title: "Software Tester", description: "You find mistakes before others do.", department: "engineering", skills: ["testing"], location: { city: "Berlin", country: "DE" },
  remote: "hybrid", employment_type: "full_time", salary: { amount_minor: 5_000_000, currency: "EUR" }, ...fields,
});
export async function newDraft(t: Team, fields?: object, who: Caller = t.admin): Promise<Job> {
  const res = await who.post<Job>(`/companies/${t.company.id}/jobs`, jobInput(fields));
  expectStatus(res, 201);
  return res.body;
}
export async function newJob(t: Team, fields?: object): Promise<Job> {
  const res = await t.admin.post<Job>(`/jobs/${(await newDraft(t, fields)).id}/publish`);
  expectStatus(res, 200);
  return res.body;
}
export async function closeJob(t: Team, id: string): Promise<Job> {
  const res = await t.admin.post<Job>(`/jobs/${id}/close`);
  expectStatus(res, 200);
  return res.body;
}
/** Runs the work in small groups, so that preparing data is not a load test. */
export async function inGroups<T, R>(items: T[], size: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map((x, k) => fn(x, i + k)))));
  return out;
}

// ---------- applications ----------

export const applicationInput = (fields: object = {}) => ({ cover_letter: "I would like to work with you.", salary_expectation: { amount_minor: 5_500_000, currency: "EUR" }, ...fields });
export const tryApply = (p: Person, jobId: string, opts?: RequestOptions) => p.post<Application>(`/jobs/${jobId}/applications`, applicationInput(), opts);
export async function apply(p: Person, jobId: string): Promise<Application> {
  const res = await tryApply(p, jobId);
  expectStatus(res, 201);
  return res.body;
}
export const decide = (who: Caller, id: string, status: Status) => who.put<Application>(`/applications/${id}/status`, { status });
export const notifications = (p: Person) => p.all<Notification>("/me/notifications?limit=100");
/** Waits until there are at least n, and gives time for one too many to appear. */
export async function settledNotifications(p: Person, n: number, timeoutMs = 15_000): Promise<Notification[]> {
  await waitFor(async () => (await notifications(p)).length >= n, { timeoutMs, intervalMs: 200, what: `${n} notifications for ${p.email}. Is the worker running?` });
  await new Promise((r) => setTimeout(r, 1500));
  return notifications(p);
}

// ---------- search ----------

export const FRESH_MS = 5000; // how far the search may be behind
export type Params = Record<string, string | number | string[]>;
export function searchPath(params: Params): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) for (const x of Array.isArray(v) ? v : [v]) q.append(k, String(x));
  return `/search/jobs?${q}`;
}
export async function search(params: Params): Promise<SearchPage> {
  const res = await api.get<SearchPage>(searchPath(params));
  expectStatus(res, 200);
  return res.body;
}
export const titles = async (params: Params) => (await search(params)).data.map((j) => j.title).sort();
/** Waits until the search knows n jobs of this company. */
export const indexed = (t: Team, n: number, timeoutMs = FRESH_MS) =>
  waitFor(async () => (await search({ company_id: t.company.id, limit: 1 })).total === n, { timeoutMs, intervalMs: 200, what: `${n} jobs of ${t.company.name} in the search within ${timeoutMs / 1000} s` });

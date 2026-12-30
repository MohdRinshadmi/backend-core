/** Creates realms and people in Keycloak, and tenants and tickets in DeskFlow. Every test makes its own data. */
import assert from "node:assert/strict";
import {
  api, collectPages, connectWs, env, expectStatus, request, uniq, uniqEmail, waitFor, type ApiResponse, type RequestOptions, type WsClient,
} from "../../tools/acceptance-kit.ts";

export type Role = "admin" | "agent" | "viewer";
export interface Connection { issuer: string; audience: string; just_in_time: boolean }
export interface Limits { requests_per_second: number; burst: number; queued_tickets: number }
export interface TenantBody { slug: string; name: string; status: string; time_zone: string; connection: Connection; limits: Limits; created_at: string }
export interface Agent { id: string; display_name: string; email: string; role: Role; active: boolean; created_at: string }
export interface Clock { target_seconds: number; due_at: string | null; state: "running" | "paused" | "met" | "breached"; completed_at: string | null; breached_at: string | null }
export interface Ticket {
  id: string; number: number; subject: string; status: "open" | "pending" | "solved"; priority: string; requester: { name: string; email: string };
  assignee: { id: string; display_name: string } | null; sla: { first_response: Clock; resolution: Clock }; created_at: string; updated_at: string;
}
export interface Comment { id: string; ticket_id: string; author: { id: string; display_name: string } | null; visibility: string; body_html: string; created_at: string }
export interface TicketImport { id: string; status: "running" | "finished"; total: number; created: number; created_at: string; finished_at: string | null }
export interface ServiceToken { id: string; name: string; purpose: string; token?: string; created_at: string; last_used_at: string | null }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string, optional = ""): void {
  const may = new Set(optional.split(" "));
  assert.deepEqual(Object.keys(value as object).filter((k) => !may.has(k)).sort(), fields.split(" ").sort());
}
export const TENANT_FIELDS = "slug name status time_zone connection limits created_at";
export const AGENT_FIELDS = "id display_name email role active created_at";
/** `sla` is there from milestone M7 on. */
export const TICKET_FIELDS = "id number subject status priority requester assignee created_at updated_at";
export const COMMENT_FIELDS = "id ticket_id author visibility body_html created_at";
export const IMPORT_FIELDS = "id status total created created_at finished_at";
export const SERVICE_TOKEN_FIELDS = "id name purpose created_at last_used_at";
export const CLOCK_FIELDS = "target_seconds due_at state completed_at breached_at";

export const secondReplica = process.env.BASE_URL_2?.trim().replace(/\/+$/, "") || undefined;

// ---------- back office ----------

const BACK_OFFICE_KEY = env("BACK_OFFICE_KEY", "only-for-acceptance-tests");
export const backOffice = {
  get: <T = any>(path: string) => api.get<T>(path, { apiKey: BACK_OFFICE_KEY }),
  post: <T = any>(path: string, json: unknown, opts: RequestOptions = {}) => api.post<T>(path, { apiKey: BACK_OFFICE_KEY, json, ...opts }),
  patch: <T = any>(path: string, json: unknown) => api.patch<T>(path, { apiKey: BACK_OFFICE_KEY, json }),
};
/** So high that only the tests about limits ever reach one. */
export const HIGH_LIMITS: Limits = { requests_per_second: 5000, burst: 10_000, queued_tickets: 50_000 };
export const tenantInput = (fields: object = {}) => {
  const slug = uniq("t");
  return {
    slug, name: `Company ${slug}`, time_zone: "Europe/Berlin", connection: { issuer: "https://idp.example.test/realms/none", audience: slug, just_in_time: false },
    first_admin: { subject: uniq("subject"), email: uniqEmail("admin"), display_name: "Ada Admin" }, limits: HIGH_LIMITS, ...fields,
  };
};

// ---------- Keycloak ----------

export const KEYCLOAK_URL = env("KEYCLOAK_URL", "http://localhost:8180").replace(/\/+$/, "");
/** Most tests share this realm, and each tenant has its own client there. The tests about single sign-on create more realms. */
export const SHARED_REALM = "deskflow-tests";
export const issuerOf = (realm: string) => `${KEYCLOAK_URL}/realms/${realm}`;
const PASSWORD = "correct horse battery";
const SECRET = "only-for-acceptance-tests";
export interface Tokens { access_token: string; id_token?: string; expires_in: number }

async function tokenRequest(realm: string, form: Record<string, string>): Promise<Tokens> {
  const res = await request<Tokens>("POST", `${issuerOf(realm)}/protocol/openid-connect/token`, {
    body: new URLSearchParams(form).toString(), headers: { "content-type": "application/x-www-form-urlencoded" }, timeoutMs: 20_000,
  });
  assert.equal(res.status, 200, `Keycloak gave no token for ${form.username ?? form.client_id} in the realm ${realm}: ${res.status} ${res.text.slice(0, 300)}`);
  return res.body;
}
let admin: { token: string; until: number } | undefined;
async function adminToken(): Promise<string> {
  if (!admin || Date.now() > admin.until) {
    const t = await tokenRequest("master", { grant_type: "password", client_id: "admin-cli", username: env("KEYCLOAK_ADMIN", "admin"), password: env("KEYCLOAK_ADMIN_PASSWORD", "admin") });
    admin = { token: t.access_token, until: Date.now() + (t.expires_in - 20) * 1000 };
  }
  return admin.token;
}
/** The admin API of Keycloak, below /admin/realms. */
export async function keycloak<T = any>(method: string, path: string, json?: unknown, ...allowed: number[]): Promise<ApiResponse<T>> {
  const res = await request<T>(method, `${KEYCLOAK_URL}/admin/realms${path}`, { token: await adminToken(), timeoutMs: 30_000, ...(json === undefined ? {} : { json }) });
  assert.ok((allowed.length ? allowed : [200, 201, 204]).includes(res.status), `Keycloak: ${method} ${path} gave ${res.status} ${res.text.slice(0, 300)}`);
  return res;
}
/** Test files run side by side and may create the shared realm at the same moment. The slower one gets an error and waits. */
const realms = new Map<string, Promise<void>>();
export function ensureRealm(realm: string): Promise<void> {
  if (!realms.has(realm)) {
    realms.set(realm, (async () => {
      try { await adminToken(); } catch (e) { throw new Error(`Cannot use Keycloak at ${KEYCLOAK_URL}. Start it and set KEYCLOAK_URL. (${(e as Error).message})`); }
      const known = async () => (await request("GET", `${issuerOf(realm)}/.well-known/openid-configuration`, { timeoutMs: 10_000 })).status === 200;
      if (await known()) return;
      await keycloak("POST", "", { realm, enabled: true, sslRequired: "none" }, 201, 409, 500);
      await waitFor(known, { timeoutMs: 30_000, intervalMs: 300, what: `the realm ${realm} in Keycloak` });
    })());
  }
  return realms.get(realm)!;
}
/** A client whose tokens carry this audience, also in the ID token, so that `aud` cannot tell the two apart. */
export async function newClient(realm: string, clientId: string, audience: string, attributes: Record<string, string> = {}): Promise<void> {
  const mapper = { name: "audience", protocol: "openid-connect", protocolMapper: "oidc-audience-mapper", config: { "included.custom.audience": audience, "access.token.claim": "true", "id.token.claim": "true" } };
  await keycloak("POST", `/${realm}/clients`, { clientId, enabled: true, publicClient: false, secret: SECRET, standardFlowEnabled: false, directAccessGrantsEnabled: true, protocolMappers: [mapper], attributes }, 201);
}
export async function newKeycloakUser(realm: string, email: string, name = "Pat Person"): Promise<string> {
  const [firstName, ...rest] = name.split(" ");
  const res = await keycloak("POST", `/${realm}/users`, { username: email, email, emailVerified: true, enabled: true, firstName, lastName: rest.join(" "), credentials: [{ type: "password", value: PASSWORD, temporary: false }] }, 201);
  return res.headers.get("location")!.split("/").at(-1)!;
}
export const userTokens = (realm: string, clientId: string, email: string): Promise<Tokens> =>
  tokenRequest(realm, { grant_type: "password", client_id: clientId, client_secret: SECRET, username: email, password: PASSWORD, scope: "openid" });

// ---------- people ----------

/** Somebody with a login. All paths are below /t/{tenant}. Gets a new token before the old one ends. */
export class Person {
  id = "";
  #tokens?: { access: string; until: number };
  constructor(readonly slug: string, readonly realm: string, readonly clientId: string, readonly email: string, readonly subject: string) {}
  async token(): Promise<string> {
    if (!this.#tokens || Date.now() > this.#tokens.until) {
      const t = await userTokens(this.realm, this.clientId, this.email);
      this.#tokens = { access: t.access_token, until: Date.now() + Math.max(t.expires_in * 1000 - 60_000, 1000) };
    }
    return this.#tokens.access;
  }
  async send<T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> { return request<T>(method, `/t/${this.slug}${path}`, { token: await this.token(), ...opts }); }
  get = <T = any>(path: string, opts?: RequestOptions) => this.send<T>("GET", path, opts);
  post = <T = any>(path: string, json?: unknown, opts?: RequestOptions) => this.send<T>("POST", path, { ...(json === undefined ? {} : { json }), ...opts });
  put = <T = any>(path: string, json: unknown) => this.send<T>("PUT", path, { json });
  patch = <T = any>(path: string, json: unknown) => this.send<T>("PATCH", path, { json });
  delete = (path: string) => this.send("DELETE", path);
  async all<T>(path: string): Promise<T[]> { return collectPages<T>(`/t/${this.slug}${path}`, { token: await this.token() }); }
  async me(): Promise<Agent> { return ok(await this.get<Agent>("/me")); }
}
/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }

/** A person who can sign in for this tenant. DeskFlow does not know them yet. */
export async function newLogin(t: Tenant, name = "Pat Person"): Promise<Person> {
  const email = uniqEmail("person");
  return new Person(t.slug, t.realm, t.slug, email, await newKeycloakUser(t.realm, email, name));
}

// ---------- tenants ----------

export interface Tenant { slug: string; realm: string; admin: Person; body: TenantBody }
export async function newTenant({ realm = SHARED_REALM, justInTime = true, ...fields }: { realm?: string; justInTime?: boolean; limits?: Partial<Limits>; time_zone?: string } = {}): Promise<Tenant> {
  const slug = uniq("t");
  await ensureRealm(realm);
  await newClient(realm, slug, slug);
  const email = uniqEmail("admin");
  const person = new Person(slug, realm, slug, email, await newKeycloakUser(realm, email, "Ada Admin"));
  const body = ok(await backOffice.post<TenantBody>("/tenants", {
    ...tenantInput({ slug, connection: { issuer: issuerOf(realm), audience: slug, just_in_time: justInTime }, first_admin: { subject: person.subject, email, display_name: "Ada Admin" } }),
    ...fields, limits: { ...HIGH_LIMITS, ...fields.limits },
  }), 201);
  person.id = (await person.me()).id;
  return { slug, realm, admin: person, body };
}
/** Needs a tenant with `just_in_time`, which is the default of newTenant. */
export async function addAgent(t: Tenant, role: Role = "agent", name = `${role} person`): Promise<Person> {
  const p = await newLogin(t, name);
  p.id = (await p.me()).id;
  if (role !== "viewer") ok(await t.admin.patch(`/agents/${p.id}`, { role }));
  return p;
}
export async function serviceToken(t: Tenant, purpose: "scim" | "intake"): Promise<ServiceToken & { token: string }> {
  return ok(await t.admin.post<ServiceToken & { token: string }>("/service-tokens", { name: `Test ${purpose}`, purpose }), 201);
}

// ---------- tickets ----------

export const ticketInput = (fields: object = {}) => ({ subject: "My parcel is lost", body_html: "<p>Where is it?</p>", requester: { name: "Rita Requester", email: "rita@example.test" }, ...fields });
export const newTicket = async (p: Person, fields?: object): Promise<Ticket> => ok(await p.post<Ticket>("/tickets", ticketInput(fields)), 201);
export const newComment = async (p: Person, ticketId: string, body_html = "<p>We are looking for it.</p>", visibility = "public"): Promise<Comment> =>
  ok(await p.post<Comment>(`/tickets/${ticketId}/comments`, { body_html, visibility }), 201);
export const getTicket = async (p: Person, id: string): Promise<Ticket> => ok(await p.get<Ticket>(`/tickets/${id}`));
/** Runs the work in small groups, so that preparing data is not a load test. */
export async function inGroups<T, R>(items: T[], size: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map((x, k) => fn(x, i + k)))));
  return out;
}

// ---------- SLA policy ----------

export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export const ALWAYS = DAYS.map((day) => ({ day, from: "00:00", to: "24:00" }));
/** Open day and night, and only `urgent` has short targets, so that nothing else runs out by accident. */
export const policy = (firstResponse = 3600, resolution = 7200, fields: object = {}) => {
  const long = { first_response_seconds: 100_000, resolution_seconds: 200_000 };
  return { time_zone: "Europe/Berlin", business_hours: ALWAYS, holidays: [] as string[], targets: { low: long, normal: long, high: long, urgent: { first_response_seconds: firstResponse, resolution_seconds: resolution } }, ...fields };
};
/** So late may DeskFlow notice a missed target. */
export const MAX_DELAY_MS = 5000;

// ---------- live updates ----------

export async function wsPath(p: Person): Promise<string> { return `/live?ticket=${encodeURIComponent(ok(await p.post<{ ticket: string }>("/ws-tickets"), 201).ticket)}`; }
export async function live(p: Person, ...topics: string[]): Promise<WsClient> {
  const ws = await connectWs(await wsPath(p));
  assert.equal((await ws.next((m) => m.type === "ready")).agent_id, p.id);
  for (const topic of topics) await subscribe(ws, topic);
  return ws;
}
export async function subscribe(ws: WsClient, topic: string): Promise<void> {
  ws.send({ type: "subscribe", topic });
  await ws.next((m) => m.type === "subscribed" && m.topic === topic);
}

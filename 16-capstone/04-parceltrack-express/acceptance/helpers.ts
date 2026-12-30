/** Creates merchants, parcels and scans, and plays the merchant's webhook receiver. Every test makes its own data. */
import assert from "node:assert/strict";
import {
  api, env, expectStatus, sleep, startMockServer, uniq, verifyWebhook, waitFor,
  type ApiResponse, type MockReply, type ReceivedRequest, type RequestOptions,
} from "../../tools/acceptance-kit.ts";

export type Scope = "shipments:read" | "shipments:write" | "webhooks:manage" | "keys:manage" | "merchants:write" | "scans:write";
export const MERCHANT_SCOPES: Scope[] = ["shipments:read", "shipments:write", "webhooks:manage", "keys:manage"];
export type Status = "created" | "in_transit" | "out_for_delivery" | "delivery_failed" | "delivered" | "returned";
export type EventType = "created" | "picked_up" | "arrived_at_depot" | "out_for_delivery" | "delivery_failed" | "delivered" | "returned";
export interface ApiKey { id: string; name: string; prefix: string; scopes: Scope[]; created_at: string; expires_at: string | null; last_used_at: string | null }
export interface NewKey extends ApiKey { key: string }
export interface Merchant { id: string; name: string; key: string; keyId: string }
export interface Place { city: string; country: string }
export interface Shipment {
  id: string; tracking_number: string; tracking_url: string; reference: string | null; status: Status;
  recipient: { name: string; address: { line1: string; line2: string | null; postal_code: string; city: string; country: string } };
  created_at: string; updated_at: string; delivered_at: string | null;
}
export interface TrackingEvent { id: string; shipment_id: string; type: EventType; occurred_at: string; recorded_at: string; location: Place | null }
export interface Scan { scan_id: string; tracking_number: string; type: EventType; occurred_at: string; location?: Place | null }
export interface ScanResult { scan_id: string; result: "recorded" | "duplicate" | "unknown_shipment"; event_id: string | null }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const SHIPMENT_FIELDS = "id tracking_number tracking_url reference status recipient created_at updated_at delivered_at";
export const KEY_FIELDS = "id name prefix scopes created_at expires_at last_used_at";
export const ENDPOINT_FIELDS = "id url event_types enabled disabled_reason created_at";
export const DELIVERY_FIELDS = "id endpoint_id status payload attempts next_attempt_at created_at";

/** The address of a second replica, or undefined. Tests that need one skip themselves visibly. */
export const secondReplica = process.env.BASE_URL_2?.trim().replace(/\/+$/, "") || undefined;

// ---------- merchants and keys ----------

export const operatorKey = () => env("OPERATOR_API_KEY");

export async function newMerchant(rate_limit = { per_second: 1000, burst: 2000 }): Promise<Merchant> {
  const res = await api.post("/v2/merchants", { apiKey: operatorKey(), json: { name: uniq("Shop"), rate_limit } });
  expectStatus(res, 201);
  const { merchant, api_key } = res.body;
  return { id: merchant.id, name: merchant.name, key: api_key.key, keyId: api_key.id };
}

export const tryNewKey = (apiKey: string, scopes: Scope[], fields: object = {}) => api.post<NewKey>("/v2/api-keys", { apiKey, json: { name: uniq("key"), scopes, ...fields } });
export async function newKey(apiKey: string, scopes: Scope[], fields: object = {}): Promise<NewKey> {
  const res = await tryNewKey(apiKey, scopes, fields);
  expectStatus(res, 201);
  return res.body;
}
/** A cheap request that every valid key may send. */
export const whoAmI = (apiKey: string, base = "") => api.get(`${base}/v2/api-keys/current`, { apiKey });

// ---------- parcels ----------

export const shipmentInput = (fields: object = {}) => ({
  reference: uniq("order"),
  recipient: { name: "Ada Example", address: { line1: "Teststr. 1", postal_code: "10115", city: "Berlin", country: "DE" } },
  ...fields,
});
export const tryShipment = (m: Merchant, json: object = shipmentInput(), opts: RequestOptions = {}) => api.post<Shipment>("/v2/shipments", { apiKey: m.key, json, ...opts });
export async function newShipment(m: Merchant, fields: object = {}): Promise<Shipment> {
  const res = await tryShipment(m, shipmentInput(fields));
  expectStatus(res, 201);
  return res.body;
}
export async function shipment(m: Merchant, id: string): Promise<Shipment> {
  const res = await api.get<Shipment>(`/v2/shipments/${id}`, { apiKey: m.key });
  expectStatus(res, 200);
  return res.body;
}

/** The time this many seconds ago. Scans must not lie in the future. */
export const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
export const scanOf = (s: Shipment, type: EventType, secondsAgo = 0, fields: Partial<Scan> = {}): Scan => ({
  scan_id: uniq("scan"), tracking_number: s.tracking_number, type, occurred_at: ago(secondsAgo), location: { city: "Leipzig", country: "DE" }, ...fields,
});
export const tryReport = (scans: object[], base = "") => api.post<{ results: ScanResult[] }>(`${base}/v2/scans`, { apiKey: operatorKey(), json: { scans } });
/** Reports scans and expects that each one is recorded. */
export async function report(...scans: Scan[]): Promise<ScanResult[]> {
  const res = await tryReport(scans);
  expectStatus(res, 200);
  assert.deepEqual(res.body.results.map((r) => [r.scan_id, r.result]), scans.map((s) => [s.scan_id, "recorded"]));
  return res.body.results;
}

/** The path of the public page. The host in tracking_url may be another one, for example a proxy. */
export function trackPath(s: Shipment): string {
  const { pathname } = new URL(s.tracking_url);
  assert.match(pathname, /^\/track\/[A-Za-z0-9_-]{22,}$/, "tracking_url needs a token with at least 128 random bits");
  return pathname;
}

// ---------- webhooks ----------

export interface Endpoint { id: string; url: string; event_types: string[]; enabled: boolean; disabled_reason: "manual" | "gone" | null; created_at: string; secret: string }
export interface Attempt { at: string; response_status: number | null; error: "timeout" | "connection_failed" | "address_not_allowed" | null; duration_ms: number }
export interface Delivery { id: string; endpoint_id: string; status: "pending" | "delivered" | "dead"; payload: { type: string; timestamp: string; data: Record<string, unknown> }; attempts: Attempt[]; next_attempt_at: string | null; created_at: string }

/** Must be the same list as WEBHOOK_RETRY_DELAYS_MS of your service. */
export const RETRY_DELAYS = env("WEBHOOK_RETRY_DELAYS_MS", "200,400,800").split(",").map(Number);
export const ATTEMPTS = RETRY_DELAYS.length + 1;
const WEBHOOK_TIMEOUT = Number(env("WEBHOOK_TIMEOUT_MS", "1000"));
/** Longer than your service waits for an answer. */
export const TOO_SLOW = WEBHOOK_TIMEOUT * 3;
/** Enough for all attempts, even if each one runs into the timeout. */
export const ALL_ATTEMPTS_MS = RETRY_DELAYS.reduce((sum, d) => sum + d * 1.2, 0) + ATTEMPTS * WEBHOOK_TIMEOUT + 15_000;

export interface Inbox { path: string; url: string; requests(): ReceivedRequest[]; waitFor(n: number, timeoutMs?: number): Promise<ReceivedRequest[]> }
export interface Receiver { inbox(reply?: (n: number, req: ReceivedRequest) => MockReply | Promise<MockReply>): Inbox; connections(): number; close(): Promise<void> }

/** The merchant's web server. Its port is known in advance, because your service must allow this private address. */
export async function startReceiver(port: number): Promise<Receiver> {
  const replies = new Map<string, NonNullable<Parameters<Receiver["inbox"]>[0]>>();
  const at = (path: string) => server.requests.filter((r) => r.path === path);
  const server = await startMockServer((req) => replies.get(req.path)?.(at(req.path).length, req) ?? { status: 404 }, port);
  return {
    inbox: (reply = () => ({ status: 200 })) => {
      const path = `/${uniq("hook")}`;
      replies.set(path, reply);
      return {
        path, url: server.url + path, requests: () => at(path),
        waitFor: (n, timeoutMs = 15_000) => waitFor(() => at(path).length >= n && at(path), { timeoutMs, what: `${n} webhook(s) at ${path}. Is the worker running, and is ${server.url} in WEBHOOK_PRIVATE_ALLOWLIST?` }),
      };
    },
    connections: () => server.connections(),
    close: () => server.close(),
  };
}

export const tryEndpoint = (m: Merchant, url: string, event_types = ["shipment.created", "shipment.status_changed"]) => api.post<Endpoint>("/v2/webhook-endpoints", { apiKey: m.key, json: { url, event_types }, timeoutMs: 20_000 });
export async function newEndpoint(m: Merchant, inbox: Inbox, event_types?: string[]): Promise<Endpoint> {
  const res = await tryEndpoint(m, inbox.url, event_types);
  expectStatus(res, 201);
  return res.body;
}
export async function endpoint(m: Merchant, id: string): Promise<Omit<Endpoint, "secret">> {
  const res = await api.get(`/v2/webhook-endpoints/${id}`, { apiKey: m.key });
  expectStatus(res, 200);
  return res.body;
}

export async function deliveries(m: Merchant, query = ""): Promise<Delivery[]> {
  const res = await api.get(`/v2/webhook-deliveries?limit=100${query}`, { apiKey: m.key });
  expectStatus(res, 200);
  return res.body.data;
}
export async function delivery(m: Merchant, id: string): Promise<Delivery> {
  const res = await api.get<Delivery>(`/v2/webhook-deliveries/${id}`, { apiKey: m.key });
  expectStatus(res, 200);
  return res.body;
}
export const deliveryBecomes = (m: Merchant, id: string, status: Delivery["status"], timeoutMs = ALL_ATTEMPTS_MS) =>
  waitFor(async () => { const d = await delivery(m, id); return d.status === status && d; }, { timeoutMs, what: `delivery ${id} to become ${status}` });

export function expectSigned(secret: string, req: ReceivedRequest): void {
  assert.deepEqual(verifyWebhook(secret, req), { ok: true });
}
/** For checks that nothing arrives. Longer than the service needs to send something. */
export const quietTime = () => sleep(2000);

export const allOk = (results: PromiseSettledResult<ApiResponse>[], status: number): void => {
  for (const r of results) {
    if (r.status === "rejected") throw r.reason;
    expectStatus(r.value, status);
  }
};

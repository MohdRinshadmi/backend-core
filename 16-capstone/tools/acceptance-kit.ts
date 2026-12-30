/**
 * Shared helpers for the capstone acceptance tests. Node built-ins and fetch only.
 *
 * Everything here talks to the service through public contracts (HTTP, SSE, WebSockets, webhooks, Mailpit, /metrics).
 * The conventions behind the assertions are in ../BASELINE.md, section 2.
 * Self-test: npx tsx --test 16-capstone/tools/acceptance-kit.test.ts
 */
import assert from "node:assert/strict";
import { exec, spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID, sign, timingSafeEqual } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

// ---------- configuration ----------

const trimSlash = (s: string) => s.replace(/\/+$/, "");
const blankToUndefined = (s: string | undefined) => (s && s.trim() !== "" ? s : undefined);

const baseUrl = trimSlash(process.env.BASE_URL ?? "http://localhost:8080");
export const config = {
  baseUrl,
  metricsUrl: blankToUndefined(process.env.METRICS_URL) ?? `${baseUrl}/metrics`,
  receiverHost: process.env.RECEIVER_HOST ?? "127.0.0.1",
  mailpitUrl: trimSlash(process.env.MAILPIT_URL ?? "http://localhost:8025"),
  logsCmd: blankToUndefined(process.env.LOGS_CMD),
  appStartCmd: blankToUndefined(process.env.APP_START_CMD),
  timeoutMs: Number(process.env.TEST_TIMEOUT_MS ?? 10_000),
};

/** Reads a project-specific variable. Fails with a clear message instead of a confusing error later. */
export function env(name: string, fallback?: string): string {
  const value = blankToUndefined(process.env[name]) ?? fallback;
  if (value === undefined) throw new Error(`Set ${name}. See the project's acceptance/README.md.`);
  return value;
}

// ---------- HTTP ----------

export interface ApiResponse<T = any> {
  status: number;
  headers: Headers;
  text: string;
  /** Parsed JSON, or undefined when the response is not JSON. */
  body: T;
  ms: number;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  json?: unknown;
  body?: RequestInit["body"];
  /** Sent as Authorization: Bearer. */
  token?: string;
  /** Sent as X-Api-Key. */
  apiKey?: string;
  idempotencyKey?: string;
  timeoutMs?: number;
  redirect?: RequestInit["redirect"];
}

const resolveUrl = (pathOrUrl: string) => (/^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${config.baseUrl}${pathOrUrl}`);

export async function request<T = any>(method: string, pathOrUrl: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
  const headers = new Headers(opts.headers);
  if (opts.token !== undefined) headers.set("authorization", `Bearer ${opts.token}`);
  if (opts.apiKey !== undefined) headers.set("x-api-key", opts.apiKey);
  if (opts.idempotencyKey !== undefined) headers.set("idempotency-key", opts.idempotencyKey);
  let body = opts.body;
  if (opts.json !== undefined) {
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
    body = JSON.stringify(opts.json);
  }
  const started = performance.now();
  const res = await fetch(resolveUrl(pathOrUrl), {
    method,
    headers,
    body,
    redirect: opts.redirect ?? "manual",
    signal: AbortSignal.timeout(opts.timeoutMs ?? config.timeoutMs),
  });
  const text = await res.text();
  const isJson = /[/+]json\b/i.test(res.headers.get("content-type") ?? "");
  const parsed = isJson && text !== "" ? JSON.parse(text) : undefined;
  return { status: res.status, headers: res.headers, text, body: parsed as T, ms: performance.now() - started };
}

export const api = {
  get: <T = any>(p: string, o?: RequestOptions) => request<T>("GET", p, o),
  head: <T = any>(p: string, o?: RequestOptions) => request<T>("HEAD", p, o),
  post: <T = any>(p: string, o?: RequestOptions) => request<T>("POST", p, o),
  put: <T = any>(p: string, o?: RequestOptions) => request<T>("PUT", p, o),
  patch: <T = any>(p: string, o?: RequestOptions) => request<T>("PATCH", p, o),
  delete: <T = any>(p: string, o?: RequestOptions) => request<T>("DELETE", p, o),
  options: <T = any>(p: string, o?: RequestOptions) => request<T>("OPTIONS", p, o),
};

/** Call in before(): one clear message instead of fifty "fetch failed" errors when the service is not running. */
export async function requireService(url = `${config.baseUrl}/healthz`): Promise<void> {
  let status: number;
  try {
    status = (await fetch(url, { signal: AbortSignal.timeout(3000) })).status;
  } catch (e) {
    const cause = (e as { cause?: { code?: string } }).cause?.code ?? (e as Error).message;
    throw new Error(`Cannot reach ${url} (${cause}). Start your service and set BASE_URL.`);
  }
  if (status !== 200) throw new Error(`${url} answered ${status}, expected 200. Is BASE_URL the right service?`);
}

/** Follows next_cursor until it is null and returns every item. */
export async function collectPages<T = any>(firstPath: string, opts: RequestOptions = {}, maxPages = 1000): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const sep = firstPath.includes("?") ? "&" : "?";
    const res: ApiResponse = await api.get(cursor === null ? firstPath : `${firstPath}${sep}cursor=${encodeURIComponent(cursor)}`, opts);
    expectStatus(res, 200);
    assert.ok(Array.isArray(res.body?.data), "a list response needs a data array");
    items.push(...res.body.data);
    assert.ok("next_cursor" in res.body, "a list response needs next_cursor (null on the last page)");
    cursor = res.body.next_cursor;
    if (cursor === null) return items;
  }
  throw new Error(`${firstPath}: still more pages after ${maxPages}. Does the cursor move forward?`);
}

// ---------- assertions ----------

export function expectStatus(res: ApiResponse, ...allowed: number[]): void {
  assert.ok(allowed.includes(res.status), `expected status ${allowed.join(" or ")}, got ${res.status}: ${res.text.slice(0, 400)}`);
}

export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  request_id: string;
  detail?: string;
  instance?: string;
  errors?: { path: string; code: string; message: string }[];
}

const LEAKS = /Traceback \(most recent call last\)|\n\s+at \S+ \(?.*:\d+:\d+\)?|goroutine \d+ \[|node_modules[\\/]|site-packages[\\/]/;

/** RFC 9457 problem details as BASELINE section 2 defines them. */
export function expectProblem(res: ApiResponse, status: number, code?: string): Problem {
  expectStatus(res, status);
  assert.match(res.headers.get("content-type") ?? "", /^application\/problem\+json\b/i, "errors must be application/problem+json");
  const p = res.body as Problem;
  for (const field of ["type", "title", "code", "request_id"] as const) {
    assert.ok(typeof p?.[field] === "string" && p[field] !== "", `problem body needs a non-empty "${field}": ${res.text.slice(0, 400)}`);
  }
  assert.equal(p.status, status, "status in the body must equal the HTTP status");
  assert.equal(res.headers.get("x-request-id"), p.request_id, "X-Request-Id and request_id must match");
  if (code !== undefined) assert.equal(p.code, code);
  if (status === 401) assert.ok(res.headers.get("www-authenticate"), "401 needs WWW-Authenticate");
  if (status === 429 || status === 503) {
    assert.match(res.headers.get("retry-after") ?? "", /^\d+$/, `${status} needs Retry-After in seconds`);
  }
  assert.doesNotMatch(res.text, LEAKS, "error bodies must not leak stack traces or file paths");
  return p;
}

/** A 422 whose errors[] names every given path. Pass all invalid fields: they must be reported together. */
export function expectInvalid(res: ApiResponse, ...paths: string[]): Problem {
  const p = expectProblem(res, 422);
  assert.ok(Array.isArray(p.errors) && p.errors.length > 0, "422 for invalid input needs errors[]");
  const reported = p.errors.map((e) => e.path);
  for (const wanted of paths) assert.ok(reported.includes(wanted), `errors[] should name "${wanted}", got: ${reported.join(", ")}`);
  return p;
}

export function expectBaselineHeaders(res: ApiResponse): void {
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.ok(res.headers.get("content-security-policy"), "Content-Security-Policy is missing");
  assert.ok(res.headers.get("x-request-id"), "X-Request-Id is missing");
  assert.equal(res.headers.get("x-powered-by"), null, "X-Powered-By must not be sent");
  assert.doesNotMatch(res.headers.get("server") ?? "", /\d/, "Server must not reveal a version");
}

// ---------- unique data, bursts, waiting ----------

/** Unique per call, so tests can run in parallel and repeatedly against the same database. */
export const uniq = (prefix = "t") => `${prefix}-${randomUUID().replaceAll("-", "").slice(0, 12)}`;
export const uniqEmail = (prefix = "user") => `${uniq(prefix)}@example.test`;
export const nowSec = () => Math.floor(Date.now() / 1000);
export const sleep = (ms: number) => delay(ms);

/** Starts n calls together. Network errors count as rejected, so a crashed server cannot look like a pass. */
export async function burst<T>(n: number, fn: (i: number) => Promise<T>): Promise<PromiseSettledResult<T>[]> {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => { open = resolve; });
  const calls = Array.from({ length: n }, (_, i) => gate.then(() => fn(i)));
  open();
  return Promise.allSettled(calls);
}

/** For example { "201": 1, "409": 49 }. Rejected calls appear as "network_error". */
export function statusCounts(results: PromiseSettledResult<ApiResponse>[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const r of results) {
    const key = r.status === "fulfilled" ? String(r.value.status) : "network_error";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

/** Polls until probe returns a truthy value. Use this instead of fixed sleeps. */
export async function waitFor<T>(
  probe: () => Promise<T | undefined | null | false> | T | undefined | null | false,
  { timeoutMs = 10_000, intervalMs = 100, what = "the condition" }: { timeoutMs?: number; intervalMs?: number; what?: string } = {},
): Promise<T> {
  const deadline = performance.now() + timeoutMs;
  let lastError: unknown;
  for (;;) {
    try {
      const value = await probe();
      if (value) return value;
      lastError = undefined;
    } catch (e) {
      lastError = e;
    }
    if (performance.now() >= deadline) {
      const why = lastError ? ` Last error: ${(lastError as Error).message}` : "";
      throw new Error(`Timed out after ${timeoutMs} ms waiting for ${what}.${why}`);
    }
    await delay(intervalMs);
  }
}

// ---------- Server-Sent Events ----------

export interface SseEvent { id?: string; event: string; data: string }
export interface SseResult { status: number; headers: Headers; events: SseEvent[]; comments: number; retryMs?: number; timedOut: boolean }

/** Reads an event stream until `until` is true, the server ends it, or the time is up. Node has no global EventSource. */
export async function readSse(
  pathOrUrl: string,
  opts: { headers?: Record<string, string>; token?: string; lastEventId?: string; until?: (events: SseEvent[]) => boolean; onOpen?: () => void | Promise<void>; timeoutMs?: number } = {},
): Promise<SseResult> {
  const headers = new Headers(opts.headers);
  headers.set("accept", "text/event-stream");
  if (opts.token !== undefined) headers.set("authorization", `Bearer ${opts.token}`);
  if (opts.lastEventId !== undefined) headers.set("last-event-id", opts.lastEventId);

  const abort = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; abort.abort(); }, opts.timeoutMs ?? config.timeoutMs);
  const out: SseResult = { status: 0, headers: new Headers(), events: [], comments: 0, timedOut: false };
  try {
    const res = await fetch(resolveUrl(pathOrUrl), { headers, signal: abort.signal });
    out.status = res.status;
    out.headers = res.headers;
    if (!res.ok || !res.body) { await res.body?.cancel(); return out; }
    await opts.onOpen?.();

    const decoder = new TextDecoder();
    let buffer = "";
    let id: string | undefined;
    let event = "";
    let data: string[] = [];
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out;
      buffer += decoder.decode(value, { stream: true });
      // Keep a trailing "\r": it may be the first half of "\r\n" split across two chunks.
      const parts = buffer.split(/\r\n|\n|\r(?!$)/);
      buffer = parts.pop()!;
      for (const line of parts) {
        if (line === "") {
          if (data.length > 0) {
            out.events.push({ ...(id !== undefined ? { id } : {}), event: event || "message", data: data.join("\n") });
            if (opts.until?.(out.events)) { abort.abort(); return out; }
          }
          event = "";
          data = [];
          continue;
        }
        if (line.startsWith(":")) { out.comments++; continue; }
        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        const val = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "data") data.push(val);
        else if (field === "event") event = val;
        else if (field === "id" && !val.includes("\0")) id = val;
        else if (field === "retry" && /^\d+$/.test(val)) out.retryMs = Number(val);
      }
    }
  } catch (e) {
    if (!timedOut) throw e;
    out.timedOut = true;
    return out;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- WebSockets ----------

export interface WsClosed { code: number; reason: string }
export interface WsClient {
  /** Every message so far, parsed as JSON where possible. */
  messages: any[];
  /** The first message, already received or still to come, that matches. Each message is returned once. */
  next<T = any>(match?: (message: any) => boolean, timeoutMs?: number): Promise<T>;
  send(message: unknown): void;
  close(code?: number): Promise<WsClosed>;
  closed: Promise<WsClosed>;
}

const toWsUrl = (pathOrUrl: string) => (/^wss?:\/\//.test(pathOrUrl) ? pathOrUrl : resolveUrl(pathOrUrl).replace(/^http/, "ws"));

export async function connectWs(pathOrUrl: string, timeoutMs = 5000): Promise<WsClient> {
  const ws = new WebSocket(toWsUrl(pathOrUrl));
  ws.binaryType = "arraybuffer";
  const messages: any[] = [];
  const unread: any[] = [];
  const waiters: { match: (m: any) => boolean; resolve: (m: any) => void }[] = [];

  ws.addEventListener("message", (ev: MessageEvent) => {
    const text = typeof ev.data === "string" ? ev.data : Buffer.from(ev.data as ArrayBuffer).toString("utf8");
    let message: any = text;
    try { message = JSON.parse(text); } catch { /* plain text */ }
    messages.push(message);
    const i = waiters.findIndex((w) => w.match(message));
    if (i >= 0) waiters.splice(i, 1)[0]!.resolve(message);
    else unread.push(message);
  });
  const closed = new Promise<WsClosed>((resolve) => {
    ws.addEventListener("close", (ev) => resolve({ code: ev.code, reason: ev.reason }));
  });
  const opened = new Promise<void>((resolve) => ws.addEventListener("open", () => resolve()));
  ws.addEventListener("error", () => { /* a close event always follows */ });

  const abort = new AbortController();
  const outcome = await Promise.race([
    opened.then(() => "open" as const),
    closed,
    delay(timeoutMs, "timeout" as const, { signal: abort.signal }).catch(() => "timeout" as const),
  ]);
  abort.abort();
  if (outcome === "timeout") { ws.close(); throw new Error(`WebSocket did not open within ${timeoutMs} ms: ${pathOrUrl}`); }
  if (outcome !== "open") throw new Error(`WebSocket refused (close code ${outcome.code}): ${pathOrUrl}`);

  return {
    messages,
    closed,
    send: (message) => ws.send(typeof message === "string" ? message : JSON.stringify(message)),
    close: (code = 1000) => { ws.close(code); return closed; },
    next: (match = () => true, waitMs = 5000) => {
      const i = unread.findIndex(match);
      if (i >= 0) return Promise.resolve(unread.splice(i, 1)[0]);
      return new Promise((resolve, reject) => {
        const waiter = { match, resolve: (m: any) => { clearTimeout(timer); resolve(m); } };
        const timer = setTimeout(() => {
          waiters.splice(waiters.indexOf(waiter), 1);
          reject(new Error(`No matching WebSocket message within ${waitMs} ms. Received: ${JSON.stringify(messages).slice(0, 400)}`));
        }, waitMs);
        waiters.push(waiter);
      });
    },
  };
}

/** Passes if the upgrade is refused, or accepted and then closed with 4401. The client cannot see the HTTP status. */
export async function expectWsRejected(pathOrUrl: string, timeoutMs = 5000): Promise<void> {
  let client: WsClient;
  try {
    client = await connectWs(pathOrUrl, timeoutMs);
  } catch (e) {
    assert.match((e as Error).message, /WebSocket refused/);
    return;
  }
  const result = await Promise.race([client.closed, delay(timeoutMs, null, { ref: false })]);
  if (result === null) { void client.close(); assert.fail("the WebSocket stayed open, expected a refusal or close code 4401"); }
  assert.equal(result.code, 4401);
}

// ---------- mock server: webhook receiver, payment provider, slow partner ----------

export interface ReceivedRequest {
  method: string;
  path: string;
  headers: http.IncomingHttpHeaders;
  rawBody: string;
  json: any;
  receivedAt: number;
}
export interface MockReply { status?: number; headers?: Record<string, string>; json?: unknown; body?: string | Buffer; delayMs?: number; /** Drop the connection without an answer. */ destroy?: boolean }
export interface MockServer {
  /** Base URL as your service sees it (RECEIVER_HOST). */
  url: string;
  requests: ReceivedRequest[];
  /** TCP connections accepted so far, to prove that keep-alive works. */
  connections(): number;
  reply(handler: (req: ReceivedRequest, n: number) => MockReply | Promise<MockReply>): void;
  waitFor(count: number, match?: (r: ReceivedRequest) => boolean, timeoutMs?: number): Promise<ReceivedRequest[]>;
  close(): Promise<void>;
}

/** Listens on a free port. Pass a port only when the service must know the address before the test starts. */
export async function startMockServer(handler: (req: ReceivedRequest, n: number) => MockReply | Promise<MockReply> = () => ({ status: 200 }), fixedPort = 0): Promise<MockServer> {
  const requests: ReceivedRequest[] = [];
  let connections = 0;
  let current = handler;
  const server = http.createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const rawBody = Buffer.concat(chunks).toString("utf8");
      let json: any;
      try { json = JSON.parse(rawBody); } catch { /* not JSON */ }
      const received: ReceivedRequest = { method: req.method ?? "", path: req.url ?? "", headers: req.headers, rawBody, json, receivedAt: Date.now() };
      requests.push(received);
      const reply = await current(received, requests.length);
      if (reply.delayMs) await delay(reply.delayMs);
      if (reply.destroy) { req.socket.destroy(); return; }
      const body = reply.json !== undefined ? JSON.stringify(reply.json) : reply.body;
      res.writeHead(reply.status ?? 200, { ...(reply.json !== undefined ? { "content-type": "application/json" } : {}), ...reply.headers });
      res.end(body);
    } catch {
      req.socket.destroy(); // the client went away, or the handler threw
    }
  });
  server.on("connection", () => { connections++; });
  // Listen on every interface only when the service runs somewhere else, for example in Docker.
  const local = ["127.0.0.1", "localhost"].includes(config.receiverHost);
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(fixedPort, local ? "127.0.0.1" : "0.0.0.0", resolve); });
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://${config.receiverHost}:${port}`,
    requests,
    connections: () => connections,
    reply: (h) => { current = h; },
    waitFor: (count, match = () => true, timeoutMs = 10_000) =>
      waitFor(() => { const hits = requests.filter(match); return hits.length >= count ? hits : false; }, { timeoutMs, what: `${count} request(s) at the mock server (${requests.length} so far)` }),
    close: () => new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}

// ---------- webhooks (Standard Webhooks v1) ----------

export const newWebhookSecret = () => `whsec_${randomBytes(24).toString("base64")}`;

export function signWebhook(secret: string, id: string, timestamp: number | string, rawBody: string): string {
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  return `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest("base64")}`;
}

/** Headers for a webhook that the test sends to the service. */
export function webhookHeaders(secret: string, rawBody: string, { id = uniq("msg"), timestamp = nowSec() }: { id?: string; timestamp?: number } = {}): Record<string, string> {
  return {
    "content-type": "application/json",
    "webhook-id": id,
    "webhook-timestamp": String(timestamp),
    "webhook-signature": signWebhook(secret, id, timestamp, rawBody),
  };
}

/** Checks a webhook that the service sent. Accepts several space-separated signatures (secret rotation). */
export function verifyWebhook(secret: string, req: Pick<ReceivedRequest, "headers" | "rawBody">, toleranceSec = 300): { ok: true } | { ok: false; reason: string } {
  const { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": signatures } = req.headers;
  if (typeof id !== "string" || typeof timestamp !== "string" || typeof signatures !== "string") return { ok: false, reason: "missing webhook-* headers" };
  if (!/^\d+$/.test(timestamp) || Math.abs(nowSec() - Number(timestamp)) > toleranceSec) return { ok: false, reason: "timestamp outside the tolerance" };
  const expected = Buffer.from(signWebhook(secret, id, timestamp, req.rawBody));
  const ok = signatures.split(" ").some((s) => {
    const given = Buffer.from(s);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  return ok ? { ok: true } : { ok: false, reason: "no matching v1 signature" };
}

// ---------- JWT and TOTP ----------

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

export function decodeJwt(token: string): { header: any; payload: any } {
  const [h, p] = token.split(".");
  if (!h || !p) throw new Error("not a JWT");
  return { header: JSON.parse(Buffer.from(h, "base64url").toString()), payload: JSON.parse(Buffer.from(p, "base64url").toString()) };
}

/** Changes claims but keeps the old signature. A correct service answers 401. */
export function tamperJwt(token: string, claims: Record<string, unknown>): string {
  const [h, , s] = token.split(".");
  return `${h}.${b64url({ ...decodeJwt(token).payload, ...claims })}.${s}`;
}

/** The classic "alg: none" attack on a real token's claims. */
export function unsignedJwt(token: string, claims: Record<string, unknown> = {}): string {
  return `${b64url({ alg: "none", typ: "JWT" })}.${b64url({ ...decodeJwt(token).payload, ...claims })}.`;
}

/** A well-formed HS256 token signed with a key of your choice: a wrong secret, or a public key (algorithm confusion). */
export function forgeHs256Jwt(payload: Record<string, unknown>, key: string, header: Record<string, unknown> = {}): string {
  const signingInput = `${b64url({ alg: "HS256", typ: "JWT", ...header })}.${b64url(payload)}`;
  return `${signingInput}.${createHmac("sha256", key).update(signingInput).digest("base64url")}`;
}

/**
 * Changes claims and signs again with the service's own test key (HS256 secret, or a PEM private key), so that only the
 * claims are wrong. First check that a token signed again without changes is accepted. Otherwise a 401 proves nothing.
 */
export function resignJwt(token: string, key: string, claims: Record<string, unknown> = {}): string {
  const { header, payload } = decodeJwt(token);
  const input = `${b64url(header)}.${b64url({ ...payload, ...claims })}`;
  const data = Buffer.from(input);
  const signature = (() => {
    switch (header.alg) {
      case "HS256": return createHmac("sha256", key).update(data).digest();
      case "RS256": return sign("sha256", data, key);
      case "ES256": return sign("sha256", data, { key, dsaEncoding: "ieee-p1363" });
      case "EdDSA": return sign(null, data, key);
      default: throw new Error(`resignJwt does not support alg ${header.alg}`);
    }
  })();
  return `${input}.${signature.toString("base64url")}`;
}

function base32Decode(text: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const c of text.toUpperCase().replace(/[\s=-]/g, "")) {
    const n = alphabet.indexOf(c);
    if (n < 0) throw new Error(`invalid base32 character "${c}"`);
    value = ((value << 5) | n) & 0xffff;
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((value >> bits) & 0xff); }
  }
  return Buffer.from(bytes);
}

/** RFC 6238 with SHA-1 and 30 s steps, as authenticator apps use it. */
export function totp(secretBase32: string, { atMs = Date.now(), digits = 6 }: { atMs?: number; digits?: number } = {}): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / 1000 / 30)));
  const mac = createHmac("sha1", base32Decode(secretBase32)).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, "0");
}

// ---------- Mailpit ----------

export interface Mail { ID: string; Subject: string; To: { Name: string; Address: string }[]; [key: string]: unknown }

export const mailpit = {
  async to(address: string): Promise<Mail[]> {
    const res = await api.get(`${config.mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`);
    expectStatus(res, 200);
    return res.body.messages as Mail[];
  },
  waitFor: (address: string, count = 1, timeoutMs = 10_000) =>
    waitFor(async () => { const mails = await mailpit.to(address); return mails.length >= count ? mails : false; }, { timeoutMs, what: `${count} mail(s) to ${address}` }),
  /** The full message, including its Text and HTML parts. */
  async read(id: string): Promise<{ Text: string; HTML: string; Subject: string }> {
    const res = await api.get(`${config.mailpitUrl}/api/v1/message/${id}`);
    expectStatus(res, 200);
    return res.body;
  },
};

// ---------- metrics ----------

export interface Sample { name: string; labels: Record<string, string>; value: number }

export function parsePrometheus(text: string): Sample[] {
  const samples: Sample[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line === "" || line.startsWith("#")) continue;
    const m = line.match(/^([a-zA-Z_:][\w:]*)(?:\{(.*)\})?\s+(\S+)/);
    if (!m) throw new Error(`not Prometheus text format: ${line}`);
    const labels: Record<string, string> = {};
    for (const l of (m[2] ?? "").matchAll(/([a-zA-Z_]\w*)="((?:[^"\\]|\\.)*)"/g)) {
      labels[l[1]!] = l[2]!.replace(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c));
    }
    const raw = m[3]!;
    samples.push({ name: m[1]!, labels, value: raw === "+Inf" ? Infinity : raw === "-Inf" ? -Infinity : Number(raw) });
  }
  return samples;
}

export async function scrapeMetrics(): Promise<Sample[]> {
  const res = await api.get(config.metricsUrl);
  expectStatus(res, 200);
  return parsePrometheus(res.text);
}

/** Adds up every sample with this name and these labels. Fails if there is none, so a typo is not read as zero. */
export function metricSum(samples: Sample[], name: string, labels: Record<string, string> = {}): number {
  const hits = samples.filter((s) => s.name === name && Object.entries(labels).every(([k, v]) => s.labels[k] === v));
  assert.ok(hits.length > 0, `metric ${name}${JSON.stringify(labels)} not found`);
  return hits.reduce((sum, s) => sum + s.value, 0);
}

// ---------- logs and startup ----------

/** Runs LOGS_CMD and checks that none of the secrets appear. Skips the test, visibly, if LOGS_CMD is not set. */
export async function expectNotLogged(t: TestContext, marker: string, secrets: string[]): Promise<void> {
  const cmd = config.logsCmd;
  if (!cmd) return t.skip("LOGS_CMD is not set");
  const read = () => new Promise<string>((resolve, reject) => {
    exec(cmd, { timeout: 15_000, maxBuffer: 64 * 1024 * 1024 }, (e, out, errOut) => (e ? reject(e) : resolve(out + errOut)));
  });
  // The marker (a request ID) proves that these are the right logs. Without it, "no secret found" means nothing.
  const logs = await waitFor(async () => { const l = await read(); return l.includes(marker) ? l : false; }, { intervalMs: 500, what: `request ID ${marker} in the output of LOGS_CMD` });
  for (const secret of secrets) assert.ok(!logs.includes(secret), `the logs contain a secret that starts with "${secret.slice(0, 4)}"`);
}

export interface StartResult { exitCode: number | null; output: string; ms: number; timedOut: boolean }

/** Starts the service with a changed environment (undefined removes a variable) and waits for it to stop by itself. */
export function startWithEnv(cmd: string, changes: Record<string, string | undefined>, timeoutMs = 15_000): Promise<StartResult> {
  const childEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const [k, v] of Object.entries(changes)) { if (v === undefined) delete childEnv[k]; else childEnv[k] = v; }
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const windows = process.platform === "win32";
    const child = spawn(cmd, { shell: true, env: childEnv, detached: !windows });
    let output = "";
    let timedOut = false;
    child.stdout.on("data", (d: Buffer) => { output += d; });
    child.stderr.on("data", (d: Buffer) => { output += d; });
    const timer = setTimeout(() => {
      timedOut = true;
      // The shell is the parent, so end the whole process tree and not only the shell.
      if (windows) spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
      else if (child.pid) process.kill(-child.pid, "SIGKILL");
    }, timeoutMs);
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (exitCode) => { clearTimeout(timer); resolve({ exitCode, output, ms: performance.now() - started, timedOut }); });
  });
}

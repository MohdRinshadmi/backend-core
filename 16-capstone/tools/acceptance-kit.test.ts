/**
 * Tests the acceptance kit against small local servers. An assertion helper that cannot fail is worse than none,
 * so most helpers are checked with a correct and with a wrong response.
 * Run: npx tsx --test 16-capstone/tools/acceptance-kit.test.ts
 */
import assert from "node:assert/strict";
import { createHash, createHmac, generateKeyPairSync, verify, type KeyObject } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { after, before, describe, it } from "node:test";
import {
  api, burst, collectPages, connectWs, decodeJwt, expectBaselineHeaders, expectInvalid, expectProblem, expectWsRejected, forgeHs256Jwt,
  metricSum, newWebhookSecret, nowSec, parsePrometheus, readSse, requireService, resignJwt, signWebhook, startMockServer, startWithEnv, statusCounts,
  tamperJwt, totp, uniq, unsignedJwt, verifyWebhook, waitFor, webhookHeaders,
} from "./acceptance-kit.ts";

const GOOD_HEADERS = {
  "x-request-id": "req-1", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
};
const problem = (extra: object = {}) => ({ type: "about:blank", title: "Validation failed", status: 422, code: "validation_failed", request_id: "req-1", errors: [{ path: "email", code: "invalid_format", message: "must be an email" }, { path: "age", code: "too_small", message: "must be at least 1" }], ...extra });

let base = "";
let inFlight = 0;
let maxInFlight = 0;
let lastEventIdSeen: string | undefined;

function send(res: http.ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}, type = "application/json") {
  res.writeHead(status, { ...GOOD_HEADERS, "content-type": type, ...headers });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url!, "http://x");
  const pj = "application/problem+json";
  switch (url.pathname) {
    case "/healthz": return send(res, 200, { status: "ok" });
    case "/problem": return send(res, 422, problem(), {}, pj);
    case "/problem-plain": return send(res, 422, problem());
    case "/problem-mismatch": return send(res, 422, problem({ status: 400 }), {}, pj);
    case "/problem-leak-json": return send(res, 422, problem({ detail: "Traceback (most recent call last)" }), {}, pj);
    case "/401-bare": return send(res, 401, problem({ status: 401 }), {}, pj);
    case "/429-bare": return send(res, 429, problem({ status: 429 }), {}, pj);
    case "/bad-headers": return send(res, 200, {}, { "x-powered-by": "Express" });
    case "/slow":
      maxInFlight = Math.max(maxInFlight, ++inFlight);
      setTimeout(() => { inFlight--; send(res, 200, {}); }, 100);
      return;
    case "/items": {
      const from = Number(url.searchParams.get("cursor") ?? 0);
      return send(res, 200, { data: [from, from + 1], next_cursor: from >= 4 ? null : String(from + 2) });
    }
    case "/items-loop": return send(res, 200, { data: [1], next_cursor: "same" });
    case "/sse": {
      lastEventIdSeen = req.headers["last-event-id"] as string | undefined;
      res.writeHead(200, { "content-type": "text/event-stream" });
      // Chunk borders fall inside a field, inside "\r\n" and inside a multi-byte character on purpose.
      const bytes = Buffer.from("retry: 2000\n\n: heartbeat\n\nid: 1\nevent: scan\ndata: {\"city\":\"Köln\"}\r\n\r\nid: 2\ndata: line one\ndata: line two\n\n");
      const cuts = [5, bytes.indexOf("ö") + 1, bytes.indexOf("\r\n") + 1, bytes.length];
      let start = 0;
      cuts.forEach((end, i) => { const part = bytes.subarray(start, end); start = end; setTimeout(() => res.write(part), i * 15); });
      return; // stays open, like a real stream
    }
    default: return send(res, 404, problem({ status: 404, code: "not_found" }), {}, pj);
  }
});

/** The smallest WebSocket server that can refuse, echo short text frames, and close with a code. */
const upgraded = new Set<Duplex>();
server.on("upgrade", (req, socket) => {
  upgraded.add(socket); // closeAllConnections() does not know about upgraded sockets
  socket.on("error", () => { /* the client may drop the connection */ });
  const ticket = new URL(req.url!, "http://x").searchParams.get("ticket");
  if (ticket === null) return void socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
  const accept = createHash("sha1").update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const frame = (opcode: number, payload: Buffer) => Buffer.concat([Buffer.from([0x80 | opcode, payload.length]), payload]);
  const closeWith = (code: number) => {
    const b = Buffer.alloc(2);
    b.writeUInt16BE(code);
    socket.write(frame(8, b));
    socket.once("data", () => socket.end()); // the client answers with its own close frame
  };
  if (ticket === "expired") return closeWith(4401);
  if (ticket === "expired-wrong-code") return closeWith(4000);
  socket.write(frame(1, Buffer.from(JSON.stringify({ type: "hello" }))));
  let buffered = Buffer.alloc(0);
  socket.on("data", (chunk: Buffer) => {
    buffered = Buffer.concat([buffered, chunk]);
    while (buffered.length >= 6) {
      const length = buffered[1]! & 0x7f;
      if (buffered.length < 6 + length) return;
      const mask = buffered.subarray(2, 6);
      const payload = Buffer.from(buffered.subarray(6, 6 + length).map((b, i) => b ^ mask[i % 4]!));
      const opcode = buffered[0]! & 0x0f;
      buffered = buffered.subarray(6 + length);
      if (opcode === 8) { socket.write(frame(8, payload)); socket.end(); return; }
      socket.write(frame(1, payload));
    }
  });
});

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => { for (const s of upgraded) s.destroy(); server.closeAllConnections(); server.close(); });

describe("HTTP helpers", () => {
  it("accepts a correct problem and reports the invalid fields", async () => {
    const res = await api.get(`${base}/problem`);
    assert.equal(expectProblem(res, 422, "validation_failed").request_id, "req-1");
    expectInvalid(res, "email", "age");
    assert.throws(() => expectInvalid(res, "email", "name"), /should name "name"/);
    expectBaselineHeaders(res);
  });
  it("rejects wrong problems", async () => {
    const res = async (p: string) => api.get(`${base}${p}`);
    const [plain, mismatch, leak, bare401, bare429] = await Promise.all(["/problem-plain", "/problem-mismatch", "/problem-leak-json", "/401-bare", "/429-bare"].map(res));
    assert.throws(() => expectProblem(plain!, 422), /problem\+json/);
    assert.throws(() => expectProblem(mismatch!, 422), /must equal the HTTP status/);
    assert.throws(() => expectProblem(leak!, 422), /must not leak/);
    assert.throws(() => expectProblem(bare401!, 401), /WWW-Authenticate/);
    assert.throws(() => expectProblem(bare429!, 429), /Retry-After/);
    assert.throws(() => expectProblem(plain!, 409), /expected status 409, got 422/);
  });
  it("notices X-Powered-By", async () => {
    const res = await api.get(`${base}/bad-headers`);
    assert.throws(() => expectBaselineHeaders(res), /X-Powered-By/);
  });
  it("walks pages to the end and stops a cursor that never moves", async () => {
    assert.deepEqual(await collectPages(`${base}/items`), [0, 1, 2, 3, 4, 5]);
    await assert.rejects(collectPages(`${base}/items-loop`, {}, 5), /still more pages/);
  });
  it("explains that the service is not running", async () => {
    await requireService(`${base}/healthz`);
    await assert.rejects(requireService("http://127.0.0.1:1/healthz"), /Cannot reach .*Start your service/);
  });
});

describe("bursts and waiting", () => {
  it("really overlaps the requests", async () => {
    const results = await burst(50, () => api.get(`${base}/slow`));
    assert.deepEqual(statusCounts(results), { "200": 50 });
    assert.ok(maxInFlight >= 40, `only ${maxInFlight} of 50 requests overlapped`);
  });
  it("counts network errors instead of hiding them", async () => {
    assert.deepEqual(statusCounts(await burst(3, () => api.get("http://127.0.0.1:1/"))), { network_error: 3 });
  });
  it("polls until the value appears, and says what it waited for", async () => {
    let n = 0;
    assert.equal(await waitFor(() => (++n >= 3 ? "ready" : undefined), { intervalMs: 5 }), "ready");
    await assert.rejects(waitFor(() => false, { timeoutMs: 30, intervalMs: 5, what: "the reminder" }), /waiting for the reminder/);
  });
  it("creates unique values", () => assert.equal(new Set(Array.from({ length: 1000 }, () => uniq())).size, 1000));
});

describe("SSE", () => {
  it("parses events across chunk borders and sends Last-Event-ID", async () => {
    const res = await readSse(`${base}/sse`, { lastEventId: "41", until: (e) => e.length === 2 });
    assert.equal(lastEventIdSeen, "41");
    assert.deepEqual(res.events, [{ id: "1", event: "scan", data: '{"city":"Köln"}' }, { id: "2", event: "message", data: "line one\nline two" }]);
    assert.deepEqual([res.retryMs, res.comments, res.timedOut], [2000, 1, false]);
  });
  it("returns what it has when time is up", async () => {
    const res = await readSse(`${base}/sse`, { timeoutMs: 300 });
    assert.deepEqual([res.events.length, res.timedOut], [2, true]);
  });
});

describe("WebSockets", () => {
  it("connects, matches messages and closes", async () => {
    const ws = await connectWs(`${base}/ws?ticket=ok`);
    ws.send({ type: "a", n: 1 });
    ws.send({ type: "b", n: 2 });
    assert.equal((await ws.next((m) => m.type === "b")).n, 2);
    assert.equal((await ws.next((m) => m.type === "a")).n, 1); // arrived earlier, still available
    assert.equal((await ws.next()).type, "hello");
    await assert.rejects(ws.next(() => true, 50), /No matching WebSocket message/);
    assert.equal((await ws.close()).code, 1000);
  });
  it("recognises refusals, and notices when there is none", async () => {
    await expectWsRejected(`${base}/ws`);
    await expectWsRejected(`${base}/ws?ticket=expired`);
    await assert.rejects(expectWsRejected(`${base}/ws?ticket=expired-wrong-code`));
    await assert.rejects(expectWsRejected(`${base}/ws?ticket=ok`, 200), /stayed open/);
  });
});

describe("mock server", () => {
  it("records requests, changes its replies and counts connections", async () => {
    const mock = await startMockServer((_, n) => ({ status: n === 1 ? 500 : 200, json: { n } }));
    const agent = new http.Agent({ keepAlive: true, maxSockets: 2 });
    const post = () => new Promise<number>((resolve, reject) => {
      const req = http.request(mock.url, { method: "POST", agent }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode!)); });
      req.on("error", reject);
      req.end('{"a":1}');
    });
    assert.equal(await post(), 500);
    assert.deepEqual(new Set(await Promise.all(Array.from({ length: 19 }, post))), new Set([200]));
    assert.equal((await mock.waitFor(20)).length, 20);
    assert.deepEqual(mock.requests[0]!.json, { a: 1 });
    assert.ok(mock.connections() <= 2, `keep-alive with 2 sockets opened ${mock.connections()} connections`);
    mock.reply(() => ({ destroy: true }));
    await assert.rejects(post());
    agent.destroy();
    await mock.close();
  });
});

describe("webhooks, JWT, TOTP, metrics", () => {
  it("signs like the Standard Webhooks reference libraries", () => {
    const signature = signWebhook("whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw", "msg_p5jXN8AQM9LWM0D4loKWxJek", 1614265330, '{"test": 2432232314}');
    assert.equal(signature, "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=");
  });
  it("verifies signatures, rotation and age", () => {
    const [secret, old] = [newWebhookSecret(), newWebhookSecret()];
    const rawBody = '{"a":1}';
    const headers = webhookHeaders(secret, rawBody);
    assert.ok(verifyWebhook(secret, { headers, rawBody }).ok);
    assert.ok(!verifyWebhook(secret, { headers, rawBody: '{"a":2}' }).ok);
    assert.ok(!verifyWebhook(old, { headers, rawBody }).ok);
    const both = { ...headers, "webhook-signature": `${webhookHeaders(old, rawBody, { id: headers["webhook-id"]!, timestamp: Number(headers["webhook-timestamp"]) })["webhook-signature"]} ${headers["webhook-signature"]}` };
    assert.ok(verifyWebhook(secret, { headers: both, rawBody }).ok && verifyWebhook(old, { headers: both, rawBody }).ok);
    assert.deepEqual(verifyWebhook(secret, { headers: webhookHeaders(secret, rawBody, { timestamp: nowSec() - 301 }), rawBody }), { ok: false, reason: "timestamp outside the tolerance" });
  });
  it("builds hostile JWTs", () => {
    const token = forgeHs256Jwt({ sub: "u1", role: "patient" }, "secret");
    const tampered = tamperJwt(token, { role: "admin" });
    assert.deepEqual(decodeJwt(tampered).payload, { sub: "u1", role: "admin" });
    assert.equal(tampered.split(".")[2], token.split(".")[2]);
    assert.equal(decodeJwt(unsignedJwt(token)).header.alg, "none");
    assert.ok(unsignedJwt(token).endsWith("."));
  });
  it("signs changed claims again with a real key", () => {
    const token = (alg: string) => forgeHs256Jwt({ sub: "u1", exp: 1 }, "secret", { alg });
    const [data, signature] = [(t: string) => Buffer.from(t.slice(0, t.lastIndexOf("."))), (t: string) => Buffer.from(t.split(".")[2]!, "base64url")];
    const hs = resignJwt(token("HS256"), "secret", { exp: 2 });
    assert.deepEqual(decodeJwt(hs).payload, { sub: "u1", exp: 2 });
    assert.deepEqual(signature(hs), createHmac("sha256", "secret").update(data(hs)).digest());
    const pem = (key: KeyObject) => key.export({ type: "pkcs8", format: "pem" }) as string;
    const ec = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const es = resignJwt(token("ES256"), pem(ec.privateKey));
    assert.ok(verify("sha256", data(es), { key: ec.publicKey, dsaEncoding: "ieee-p1363" }, signature(es)));
    const ed = generateKeyPairSync("ed25519");
    const eddsa = resignJwt(token("EdDSA"), pem(ed.privateKey));
    assert.ok(verify(null, data(eddsa), ed.publicKey, signature(eddsa)));
    assert.throws(() => resignJwt(token("none"), "secret"), /does not support/);
  });
  it("matches the RFC 6238 test vectors", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"
    const vectors = { 59: "94287082", 1111111109: "07081804", 1111111111: "14050471", 1234567890: "89005924" };
    for (const [t, code] of Object.entries(vectors)) assert.equal(totp(secret, { atMs: Number(t) * 1000, digits: 8 }), code);
  });
  it("reads Prometheus text", () => {
    const s = parsePrometheus('# TYPE r counter\nr{route="/a",status="200"} 3\nr{route="/b",status="200"} 4 1700000000\nb_bucket{le="+Inf"} 7\nq{v="a\\"b,c}"} 1\nup 1\n');
    assert.equal(metricSum(s, "r", { status: "200" }), 7);
    assert.equal(metricSum(s, "r", { route: "/a" }), 3);
    assert.equal(s.find((x) => x.name === "q")!.labels.v, 'a"b,c}');
    assert.throws(() => metricSum(s, "typo_total"), /not found/);
  });
});

describe("startup checks", () => {
  const node = (code: string) => `"${process.execPath}" -e "${code}"`;
  it("returns the exit code and output for a broken environment", async () => {
    const cmd = node("if (process.env.KIT_DB) setTimeout(() => {}, 60000); else { console.error('KIT_DB is required'); process.exitCode = 3; }");
    const res = await startWithEnv(cmd, { KIT_DB: undefined });
    assert.equal(res.exitCode, 3);
    assert.match(res.output, /KIT_DB is required/);
    assert.equal(res.timedOut, false);
  });
  it("stops a service that keeps running", async () => {
    const res = await startWithEnv(node("setTimeout(() => {}, 60000)"), {}, 700);
    assert.equal(res.timedOut, true);
    assert.ok(res.ms < 10_000);
  });
});

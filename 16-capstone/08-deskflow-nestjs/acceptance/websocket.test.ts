/** Milestone M6: agents see what happens without asking, on every instance. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import net from "node:net";
import { before, describe, it } from "node:test";
import { api, config, connectWs, env, expectProblem, expectWsRejected, requireService, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import { addAgent, backOffice, inGroups, live, newComment, newLogin, newTenant, newTicket, ok, secondReplica, serviceToken, subscribe, wsPath, type Tenant } from "./helpers.ts";

const HEARTBEAT_MS = Number(env("WS_HEARTBEAT_MS", "1000"));
let t: Tenant;
before(async () => { await requireService(); t = await newTenant(); });

/** A client without a WebSocket library, so that it can misbehave. */
async function rawClient(path: string) {
  const url = new URL(config.baseUrl);
  assert.equal(url.protocol, "http:", "this test needs BASE_URL with http:");
  const socket = net.connect(Number(url.port || 80), url.hostname);
  const state = { opcodes: [] as number[], bytes: 0, ended: false };
  let buffer = Buffer.alloc(0);
  let upgraded = false;
  socket.on("error", () => { /* "close" follows */ });
  socket.on("close", () => { state.ended = true; });
  socket.on("data", (chunk: Buffer) => {
    state.bytes += chunk.length;
    buffer = Buffer.concat([buffer, chunk]);
    if (!upgraded) {
      const end = buffer.indexOf("\r\n\r\n");
      if (end < 0) return;
      assert.match(buffer.subarray(0, end).toString("latin1"), /^HTTP\/1\.1 101/);
      buffer = buffer.subarray(end + 4);
      upgraded = true;
    }
    for (;;) { // frames from a server are never masked
      if (buffer.length < 2) return;
      let length = buffer[1]! & 0x7f, head = 2;
      if (length === 126) { if (buffer.length < 4) return; length = buffer.readUInt16BE(2); head = 4; }
      else if (length === 127) { if (buffer.length < 10) return; length = Number(buffer.readBigUInt64BE(2)); head = 10; }
      if (buffer.length < head + length) return;
      state.opcodes.push(buffer[0]! & 0x0f);
      buffer = buffer.subarray(head + length);
    }
  });
  socket.write(`GET ${path} HTTP/1.1\r\nHost: ${url.host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${randomBytes(16).toString("base64")}\r\n\r\n`);
  await waitFor(() => upgraded, { timeoutMs: 5000, intervalMs: 20, what: "the upgrade" });
  const send = (message: object) => {
    const data = Buffer.from(JSON.stringify(message)); // shorter than 126 bytes
    const mask = randomBytes(4);
    socket.write(Buffer.concat([Buffer.from([0x81, 0x80 | data.length]), mask, data.map((byte, i) => byte ^ mask[i % 4]!)]));
  };
  return { socket, state, send };
}

describe("tickets for the door", () => {
  it("M6: work once", async () => {
    const path = await wsPath(t.admin);
    const ws = await connectWs(path);
    assert.equal((await ws.next((m) => m.type === "ready")).agent_id, t.admin.id);
    await expectWsRejected(path);
    await ws.close();
    await expectWsRejected("/live");
    await expectWsRejected("/live?ticket=made-up");
    await expectWsRejected(`/live?ticket=${encodeURIComponent(await t.admin.token())}`);
  });

  it("M6: end after 30 seconds", { timeout: 60_000 }, async () => {
    const path = await wsPath(t.admin);
    await sleep(31_000);
    await expectWsRejected(path);
  });

  it("M6: cost a valid login", async () => {
    expectProblem(await api.post(`/t/${t.slug}/ws-tickets`), 401, "unauthenticated");
    expectProblem(await api.post(`/t/${t.slug}/ws-tickets`, { apiKey: (await serviceToken(t, "intake")).token }), 403, "insufficient_scope");
  });
});

describe("live updates", () => {
  it("M6: arrive for new tickets, changes and comments", async () => {
    const watcher = await addAgent(t, "viewer");
    const ws = await live(watcher, "tickets");
    const ticket = await newTicket(t.admin);
    assert.deepEqual((await ws.next((m) => m.type === "ticket.created" && m.ticket.id === ticket.id)).ticket, ticket);
    ok(await t.admin.patch(`/tickets/${ticket.id}`, { priority: "high" }));
    assert.equal((await ws.next((m) => m.type === "ticket.updated" && m.ticket.id === ticket.id)).ticket.priority, "high");

    await subscribe(ws, `ticket:${ticket.id}`);
    const c = await newComment(t.admin, ticket.id, "<b>Hi</b><script>alert(1)</script>");
    assert.deepEqual((await ws.next((m) => m.type === "comment.created")).comment, c);
    ws.send({ type: "unsubscribe", topic: `ticket:${ticket.id}` });
    await ws.next((m) => m.type === "unsubscribed");
    await newComment(t.admin, ticket.id, "nobody listens");
    await sleep(1000);
    assert.ok(!ws.messages.some((m) => m.comment?.body_html === "nobody listens"));
    await ws.close();
  });

  it("M6: never cross the border between tenants", async () => {
    const other = await newTenant();
    const ticket = await newTicket(t.admin);
    const ws = await live(other.admin, "tickets");
    for (const topic of [`ticket:${ticket.id}`, `tickets:${t.slug}`, "ticket:*", "*"]) {
      ws.send({ type: "subscribe", topic });
      assert.match((await ws.next((m) => m.type === "error")).code, /^(not_found|invalid_message)$/, topic);
    }
    ok(await t.admin.patch(`/tickets/${ticket.id}`, { subject: "private" }));
    const own = await newTicket(other.admin);
    await ws.next((m) => m.type === "ticket.created" && m.ticket.id === own.id);
    await sleep(500);
    assert.deepEqual(ws.messages.filter((m) => m.ticket).map((m) => m.ticket.id), [own.id]);
    await ws.close();
  });

  it("M6: show who else is looking at a ticket", async () => {
    const other = await addAgent(t, "agent", "Olga Other");
    const topic = `ticket:${(await newTicket(t.admin)).id}`;
    const ids = (m: any) => m.viewers.map((v: any) => v.id).sort();
    const one = await live(t.admin, topic);
    await one.next((m) => m.type === "viewers" && ids(m).join() === t.admin.id);
    const both = [t.admin.id, other.id].sort().join();
    const [tab1, tab2] = [await live(other, topic), await live(other, topic)]; // two tabs, one person
    await one.next((m) => m.type === "viewers" && ids(m).join() === both);
    await tab2.next((m) => m.type === "viewers" && ids(m).join() === both);
    await tab1.close();
    await sleep(1000);
    assert.equal(ids(one.messages.filter((m) => m.type === "viewers").at(-1)).join(), both, "one closed tab removed a person who is still there");
    await tab2.close();
    await one.next((m) => m.type === "viewers" && ids(m).join() === t.admin.id, 6000);
    await one.close();
  });

  it("M6: reach agents on another instance", async (ctx) => {
    if (!secondReplica) return ctx.skip("BASE_URL_2 is not set");
    const base = secondReplica.replace(/^http/, "ws");
    const path = await wsPath(t.admin); // the ticket comes from the first instance
    const ws = await connectWs(base + path);
    await ws.next((m) => m.type === "ready");
    await subscribe(ws, "tickets");
    const ticket = await newTicket(t.admin);
    await ws.next((m) => m.type === "ticket.created" && m.ticket.id === ticket.id);
    await expectWsRejected(path); // used up everywhere
    await ws.close();
  });
});

describe("clients that behave badly", () => {
  it("M6: hear about their mistakes", async () => {
    const ws = await live(t.admin);
    for (const message of ["not json", "null", "[]", { type: "dance" }, { type: "subscribe" }, { type: "subscribe", topic: 7 }]) {
      ws.send(message);
      assert.equal((await ws.next((m) => m.type === "error")).code, "invalid_message", JSON.stringify(message));
    }
    ws.send({ type: "subscribe", topic: "x".repeat(5000) });
    assert.equal((await ws.closed).code, 1009);
  });

  it("M6: cannot subscribe without end", async () => {
    const tickets = await inGroups(Array.from({ length: 51 }), 10, () => newTicket(t.admin));
    const ws = await live(t.admin, ...tickets.slice(0, 50).map((x) => `ticket:${x.id}`));
    ws.send({ type: "subscribe", topic: `ticket:${tickets[50]!.id}` });
    assert.equal((await ws.next((m) => m.type === "error")).code, "too_many_subscriptions");
    await ws.close();
  });

  it("M6: are pinged, and cut off if they do not answer", async () => {
    const quiet = await rawClient(await wsPath(t.admin));
    const healthy = await live(t.admin); // answers by itself
    await waitFor(() => quiet.state.ended, { timeoutMs: HEARTBEAT_MS * 4 + 2000, intervalMs: 50, what: "the end of a connection without answers" });
    assert.ok(quiet.state.opcodes.includes(0x9), "no ping arrived");
    healthy.send({ type: "subscribe", topic: "tickets" });
    await healthy.next((m) => m.type === "subscribed");
    await healthy.close();
  });

  it("M6: do not slow down the others when they stop reading", { timeout: 60_000 }, async () => {
    const ticket = await newTicket(t.admin);
    const fast = await live(t.admin, `ticket:${ticket.id}`);
    const slow = await rawClient(await wsPath(t.admin));
    slow.send({ type: "subscribe", topic: `ticket:${ticket.id}` });
    await waitFor(() => slow.state.opcodes.length >= 2, { timeoutMs: 5000, intervalMs: 20, what: "the subscription" });
    slow.socket.pause();
    const text = "x".repeat(19_000);
    const n = 300; // about 6 MB
    await inGroups(Array.from({ length: n }), 10, (_, i) => newComment(t.admin, ticket.id, `${i} ${text}`));
    await waitFor(() => fast.messages.filter((m) => m.type === "comment.created").length === n, { timeoutMs: 10_000, intervalMs: 100, what: "all comments at the fast client" });
    await sleep(HEARTBEAT_MS * 3);
    slow.socket.resume();
    await waitFor(() => slow.state.ended, { timeoutMs: 5000, intervalMs: 50, what: "the end of the slow connection" });
    assert.ok(slow.state.bytes < n * text.length, "the service kept everything in memory for a client that does not read");
    await fast.close();
  });
});

describe("people who may not listen any more", () => {
  it("M6: lose the connection when the directory switches them off", async () => {
    const x = await newTenant({ justInTime: false });
    const { token } = await serviceToken(x, "scim");
    const p = await newLogin(x);
    const users = `/t/${x.slug}/scim/v2/Users`;
    const user = ok(await api.post(users, { token, json: { schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"], externalId: p.subject, userName: p.email, roles: [{ value: "agent" }] }, headers: { "content-type": "application/scim+json" } }), 201);
    p.id = user.id;
    const [gone, stays] = [await live(p, "tickets"), await live(x.admin, "tickets")];
    ok(await api.patch(`${users}/${user.id}`, { token, json: { schemas: ["urn:ietf:params:scim:api:messages:2.0:PatchOp"], Operations: [{ op: "replace", path: "active", value: false }] }, headers: { "content-type": "application/scim+json" } }));
    const end = await Promise.race([gone.closed, sleep(6000)]);
    assert.equal(end && end.code, 4403);
    await newTicket(x.admin);
    await stays.next((m) => m.type === "ticket.created");
    ok(await backOffice.patch(`/tenants/${x.slug}`, { status: "suspended" }));
    const all = await Promise.race([stays.closed, sleep(6000)]);
    assert.equal(all && all.code, 4403, "the tenant is suspended, but its connections live on");
  });
});

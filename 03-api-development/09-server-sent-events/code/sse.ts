/**
 * SSE with replay: disconnect, miss events, reconnect with Last-Event-ID, lose nothing.
 * Run: npx tsx 03-api-development/09-server-sent-events/code/sse.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type Event = { id: number; data: unknown };
const events: Event[] = []; // in production: a Redis Stream or a table
const listeners = new Set<(e: Event) => void>();
function publish(data: unknown) {
  const e = { id: events.length + 1, data };
  events.push(e); // store first, then notify
  listeners.forEach((l) => l(e));
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
  const send = (e: Event) => res.write(`id: ${e.id}\ndata: ${JSON.stringify(e.data)}\n\n`);
  const last = Number(req.headers["last-event-id"] ?? events.length); // new visitors start from now
  res.write("retry: 2000\n\n");
  events.filter((e) => e.id > last).forEach(send); // replay
  listeners.add(send);
  const beat = setInterval(() => res.write(": ping\n\n"), 15_000);
  res.on("close", () => { listeners.delete(send); clearInterval(beat); });
});
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/`;

/** Reads until `count` events arrive, then hangs up. */
async function listen(count: number, lastId?: number, onReady?: () => void): Promise<Event[]> {
  const ac = new AbortController();
  const res = await fetch(url, { signal: ac.signal, headers: lastId === undefined ? {} : { "Last-Event-ID": String(lastId) } });
  const out: Event[] = [];
  let buf = "";
  const decoder = new TextDecoder();
  for await (const chunk of res.body as any as AsyncIterable<Uint8Array>) {
    buf += decoder.decode(chunk, { stream: true });
    const blocks = buf.split("\n\n");
    buf = blocks.pop()!; // may be half a message
    for (const b of blocks) {
      if (b.startsWith("retry:")) onReady?.();
      const id = /^id: (\d+)$/m.exec(b), data = /^data: (.*)$/m.exec(b);
      if (id && data) out.push({ id: +id[1], data: JSON.parse(data[1]) });
    }
    if (out.length >= count) break;
  }
  ac.abort();
  return out;
}

const before = await listen(2, undefined, () => { publish("a"); publish("b"); });
assert.deepEqual(before.map((e) => e.data), ["a", "b"]);
publish("c"); // nobody is connected now
publish("d");
const after = await listen(2, before.at(-1)!.id);
assert.deepEqual(after.map((e) => e.data), ["c", "d"]);
console.log("received", [...before, ...after].map((e) => e.data).join(", "), "with nothing lost across the disconnect");
await new Promise((r) => setTimeout(r, 50));
assert.equal(listeners.size, 0); // cleaned up
server.close();
server.closeAllConnections();

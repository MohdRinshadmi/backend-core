/**
 * A tiny Redis: the real wire protocol (RESP) over TCP, with strings, expiry, locks and sorted sets.
 * Teaching code. It shows why commands are atomic, and what pipelining saves.
 * Run: npx tsx 05-caching/03-redis/code/mini-redis.ts
 */
import net from "node:net";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type Reply = string | number | null | Error | Reply[];

// ── RESP: every message starts with a type character and ends with \r\n ──
const bulk = (s: string) => `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
const command = (args: string[]) => `*${args.length}\r\n${args.map(bulk).join("")}`;
const encode = (r: Reply): string =>
  r === null ? "$-1\r\n" : typeof r === "number" ? `:${r}\r\n` : r instanceof Error ? `-${r.message}\r\n`
    : Array.isArray(r) ? `*${r.length}\r\n${r.map(encode).join("")}` : bulk(r);

/** Returns the value and where the next one starts, or undefined if bytes are still missing. */
function decode(buf: Buffer, at = 0): { value: Reply; next: number } | undefined {
  const eol = buf.indexOf("\r\n", at);
  if (eol === -1) return;
  const line = buf.toString("utf8", at + 1, eol), n = Number(line);
  let next = eol + 2;
  switch (String.fromCharCode(buf[at])) {
    case "+": return { value: line, next };
    case "-": return { value: new Error(line), next };
    case ":": return { value: n, next };
    case "$": {
      if (n === -1) return { value: null, next };
      if (buf.length < next + n + 2) return;
      return { value: buf.toString("utf8", next, next + n), next: next + n + 2 };
    }
    case "*": {
      const value: Reply[] = [];
      for (let i = 0; i < n; i++) {
        const item = decode(buf, next);
        if (!item) return;
        value.push(item.value);
        next = item.next;
      }
      return { value, next };
    }
  }
  throw new Error("protocol error");
}
/** TCP delivers bytes, not messages: keep what is incomplete. */
function messages(onMessage: (m: Reply) => void) {
  let buf: Buffer = Buffer.alloc(0);
  return (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk]);
    for (let m = decode(buf); m; m = decode(buf)) { buf = buf.subarray(m.next); onMessage(m.value); }
  };
}

// ── The server ──────────────────────────────────────────────────────────
type Value = { data: string | Map<string, number>; expiresAt?: number };
const store = new Map<string, Value>();
const wrongType = () => new Error("WRONGTYPE Operation against a key holding the wrong kind of value");
function live(key: string): Value | undefined {
  const v = store.get(key);
  if (v?.expiresAt !== undefined && v.expiresAt <= Date.now()) { store.delete(key); return; } // expired, removed when touched
  return v;
}

/** No await anywhere: a command runs to the end before the next one starts. That is the atomicity. */
function execute([name, key, ...args]: string[]): Reply {
  const v = key === undefined ? undefined : live(key);
  switch (name.toUpperCase()) {
    case "GET": return !v ? null : typeof v.data === "string" ? v.data : wrongType();
    case "SET": {
      const [value, ...options] = args;
      const opts = options.map((o) => o.toUpperCase());
      if (opts.includes("NX") && v) return null;
      const px = opts.indexOf("PX");
      // Without KEEPTTL, an old expiry is dropped
      const expiresAt = px >= 0 ? Date.now() + Number(opts[px + 1]) : opts.includes("KEEPTTL") ? v?.expiresAt : undefined;
      store.set(key, { data: value, expiresAt });
      return "OK";
    }
    case "INCR": {
      if (v && typeof v.data !== "string") return wrongType();
      const n = Number(v?.data ?? "0") + 1;
      if (!Number.isSafeInteger(n)) return new Error("ERR value is not an integer or out of range");
      store.set(key, { data: String(n), expiresAt: v?.expiresAt });
      return n;
    }
    case "DEL": return store.delete(key) ? 1 : 0;
    case "PTTL": return !v ? -2 : v.expiresAt === undefined ? -1 : v.expiresAt - Date.now();
    case "ZINCRBY": {
      if (v && typeof v.data === "string") return wrongType();
      const set = (v?.data as Map<string, number> | undefined) ?? new Map<string, number>();
      const score = (set.get(args[1]) ?? 0) + Number(args[0]);
      set.set(args[1], score);
      if (!v) store.set(key, { data: set });
      return String(score);
    }
    case "ZREVRANGE": { // real Redis keeps a skip list, so it need not sort
      if (v && typeof v.data === "string") return wrongType();
      const sorted = [...((v?.data as Map<string, number> | undefined) ?? [])].sort((a, b) => b[1] - a[1]);
      return sorted.slice(Number(args[0]), Number(args[1]) + 1).flatMap(([member, score]) => [member, String(score)]);
    }
    default: return new Error(`ERR unknown command '${name}'`);
  }
}
const server = net.createServer((socket) => {
  socket.on("error", () => socket.destroy());
  socket.on("data", messages((m) => socket.write(encode(execute(m as string[])))));
});
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;

// ── The client: replies come back in the order of the commands ──────────
const socket = net.connect({ port });
const waiting: { resolve: (r: Reply) => void; reject: (e: Error) => void }[] = [];
socket.on("data", messages((m) => { const w = waiting.shift()!; m instanceof Error ? w.reject(m) : w.resolve(m); }));
const redis = (...args: (string | number)[]) => new Promise<Reply>((resolve, reject) => {
  waiting.push({ resolve, reject });
  socket.write(command(args.map(String)));
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 1. Values with expiry
await redis("SET", "greeting", "വണക്കം", "PX", 60);
assert.equal(await redis("GET", "greeting"), "വണക്കം");
await sleep(90);
assert.equal(await redis("GET", "greeting"), null);
await redis("SET", "k", "a", "PX", 10_000);
await redis("SET", "k", "b"); // the expiry is gone, silently
assert.equal(await redis("PTTL", "k"), -1);
console.log("SET without KEEPTTL removed the expiry");

// 2. Read, calculate, write in the client: a race. One command: none.
await Promise.all(Array.from({ length: 100 }, async () => {
  const n = Number(await redis("GET", "views"));
  await redis("SET", "views", n + 1);
}));
const raced = Number(await redis("GET", "views"));
await redis("DEL", "views");
await Promise.all(Array.from({ length: 100 }, () => redis("INCR", "views")));
console.log(`100 visits: GET + SET counted ${raced}, INCR counted ${await redis("GET", "views")}`);
assert.ok(raced < 100);
assert.equal(await redis("GET", "views"), "100");

// 3. A lock with NX: one of ten workers gets it, and it disappears if the owner dies
const tries = await Promise.all(Array.from({ length: 10 }, (_, i) => redis("SET", "lock:report", `worker-${i}`, "NX", "PX", 50)));
assert.equal(tries.filter((r) => r === "OK").length, 1);
await sleep(80);
assert.equal(await redis("SET", "lock:report", "worker-x", "NX", "PX", 50), "OK");
console.log("lock: 1 of 10 workers got it, and it was free again after it expired");

// 4. A leaderboard
for (const [player, points] of [["ada", 40], ["bob", 70], ["cy", 10], ["ada", 50]] as const) await redis("ZINCRBY", "board", points, player);
const top = await redis("ZREVRANGE", "board", 0, 1);
assert.deepEqual(top, ["ada", "90", "bob", "70"]);
console.log("top two:", top);
await assert.rejects(redis("GET", "board"), /WRONGTYPE/);

// 5. Pipelining: the same commands, without waiting for each answer
let t = performance.now();
for (let i = 0; i < 2000; i++) await redis("INCR", "a");
const oneByOne = performance.now() - t;
t = performance.now();
await Promise.all(Array.from({ length: 2000 }, () => redis("INCR", "b")));
const pipelined = performance.now() - t;
assert.equal(await redis("GET", "a"), await redis("GET", "b"));
console.log(`2,000 commands: ${oneByOne.toFixed(0)} ms one by one, ${pipelined.toFixed(0)} ms pipelined (the gap grows with network distance)`);
socket.end();
server.close();

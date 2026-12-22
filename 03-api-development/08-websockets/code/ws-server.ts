/**
 * A minimal WebSocket server from scratch: handshake, origin check, framing, broadcast, ping.
 * Teaching code (no fragmentation or 64-bit lengths). Use the ws package in production.
 * Run: npx tsx 03-api-development/08-websockets/code/ws-server.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Duplex } from "node:stream";
import type { AddressInfo } from "node:net";

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const TEXT = 1, CLOSE = 8, PING = 9, PONG = 10;
const MAX = 64 * 1024 - 1;

function frame(opcode: number, payload: Buffer | string = ""): Buffer {
  const data = Buffer.from(payload);
  const head = data.length < 126 ? Buffer.from([0x80 | opcode, data.length])
    : Buffer.from([0x80 | opcode, 126, data.length >> 8, data.length & 255]);
  return Buffer.concat([head, data]);
}

/** TCP is a byte stream: a chunk may hold half a frame or three frames, so keep a buffer. */
function reader(onFrame: (opcode: number, data: Buffer) => void, onError: () => void) {
  let buf = Buffer.alloc(0);
  return (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      let len = buf[1] & 127, at = 2;
      if (len === 127 || !(buf[1] & 128)) return onError(); // too large, or an unmasked client
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; }
      if (buf.length < at + 4 + len) return; // wait for the rest
      const mask = buf.subarray(at, at + 4);
      const data = Buffer.from(buf.subarray(at + 4, at + 4 + len)).map((b, i) => b ^ mask[i % 4]);
      const opcode = buf[0] & 15;
      buf = buf.subarray(at + 4 + len);
      onFrame(opcode, Buffer.from(data));
    }
  };
}

const clients = new Set<Duplex>();
const allowedOrigins = new Set<string | undefined>(["https://app.example.com", undefined]); // undefined: not a browser
const server = http.createServer((_q, res) => res.writeHead(426).end("Upgrade Required"));
server.on("upgrade", (req, socket: Duplex) => {
  socket.on("error", () => socket.destroy());
  const key = req.headers["sec-websocket-key"];
  if (!key || !allowedOrigins.has(req.headers.origin)) return void socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
  const accept = createHash("sha1").update(key + GUID).digest("base64");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  clients.add(socket);
  socket.on("close", () => clients.delete(socket));
  socket.on("data", reader((op, data) => {
    if (op === TEXT) for (const c of clients) { if (c.writableLength < MAX * 16) c.write(frame(TEXT, data)); else c.destroy(); } // slow client
    if (op === PING) socket.write(frame(PONG, data));
    if (op === CLOSE) socket.end(frame(CLOSE, data));
  }, () => socket.destroy()));
});
const heartbeat = setInterval(() => clients.forEach((c) => c.write(frame(PING))), 30_000);

await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;

// Node 22+ ships a browser-compatible WebSocket client
const open = async () => {
  const ws = new WebSocket(`ws://localhost:${port}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  return ws;
};
const [ada, bob] = [await open(), await open()];
const got = new Promise<string>((r) => { bob.onmessage = (e) => r(String(e.data)); });
const text = "hello ".repeat(100) + "വിദ്യ"; // long enough for the 16-bit length form
ada.send(text);
assert.equal(await got, text);
console.log("bob received ada's broadcast");

const refused = await new Promise<number>((resolve) => {
  http.get({ port, headers: { Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "x", Origin: "https://evil.example" } },
    (res) => { res.resume(); resolve(res.statusCode!); });
});
assert.equal(refused, 403);
console.log("a connection from another origin was refused");
clearInterval(heartbeat);
ada.close();
bob.close();
server.close();
setTimeout(() => clients.forEach((c) => c.destroy()), 100);

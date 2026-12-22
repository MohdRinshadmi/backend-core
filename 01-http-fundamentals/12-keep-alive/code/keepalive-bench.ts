/**
 * Count TCP connections and compare time with and without keep-alive.
 * Run: npx tsx 01-http-fundamentals/12-keep-alive/code/keepalive-bench.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

let connections = 0;
const server = http.createServer((_req, res) => res.end("ok"));
server.on("connection", () => connections++);
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;

const get = (agent: http.Agent) =>
  new Promise<void>((resolve, reject) =>
    http.get({ port, agent }, (res) => res.resume().on("end", () => setImmediate(resolve))).on("error", reject));

async function run(keepAlive: boolean, n = 300) {
  const agent = new http.Agent({ keepAlive, maxSockets: 1 });
  connections = 0;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) await get(agent);
  const ms = performance.now() - t0;
  agent.destroy();
  console.log(`keepAlive=${keepAlive}: ${n} requests, ${connections} connections, ${ms.toFixed(0)} ms`);
  return connections;
}

assert.equal(await run(false), 300);
assert.equal(await run(true), 1);
console.log("This is localhost with no TLS. Real networks add round trips to every new connection.");
server.close();

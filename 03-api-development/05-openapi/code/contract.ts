/**
 * One definition → an OpenAPI document AND a contract test. A drifting handler is caught.
 * Run: npx tsx 03-api-development/05-openapi/code/contract.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type Schema =
  | { type: "string"; enum?: string[]; pattern?: string }
  | { type: "integer"; minimum?: number; maximum?: number }
  | { type: "array"; items: Schema }
  | { type: "object"; required: string[]; properties: Record<string, Schema> };

/** Enough JSON Schema for this demo. Use ajv for the full standard. */
function check(s: Schema, v: unknown, path = "body"): string[] {
  switch (s.type) {
    case "string":
      if (typeof v !== "string") return [`${path}: expected string, got ${typeof v}`];
      if (s.enum && !s.enum.includes(v)) return [`${path}: "${v}" is not one of ${s.enum.join(", ")}`];
      return s.pattern && !new RegExp(s.pattern).test(v) ? [`${path}: does not match ${s.pattern}`] : [];
    case "integer":
      if (!Number.isInteger(v)) return [`${path}: expected integer, got ${typeof v}`];
      return (v as number) < (s.minimum ?? -Infinity) || (v as number) > (s.maximum ?? Infinity) ? [`${path}: out of range`] : [];
    case "array":
      return Array.isArray(v) ? v.flatMap((x, i) => check(s.items, x, `${path}[${i}]`)) : [`${path}: expected array`];
    case "object": {
      if (typeof v !== "object" || v === null) return [`${path}: expected object`];
      const o = v as Record<string, unknown>;
      return [
        ...s.required.filter((k) => !(k in o)).map((k) => `${path}.${k}: missing`),
        ...Object.keys(o).filter((k) => !s.properties[k]).map((k) => `${path}.${k}: not documented`), // finds leaks, too
        ...Object.entries(s.properties).flatMap(([k, p]) => (k in o ? check(p, o[k], `${path}.${k}`) : [])),
      ];
    }
  }
}

const Order: Schema = {
  type: "object", required: ["id", "status", "total"],
  properties: {
    id: { type: "string", pattern: "^ord_" }, status: { type: "string", enum: ["open", "paid"] }, total: { type: "integer", minimum: 0 },
  },
};
const Problem: Schema = { type: "object", required: ["code"], properties: { code: { type: "string" } } };

type Operation = {
  operationId: string; path: string; param: { name: string; schema: Schema };
  responses: Record<number, { description: string; schema: Schema }>;
  handler: (param: string) => { status: number; body: unknown };
};
const operations: Operation[] = [
  {
    operationId: "getOrder", path: "/orders/{id}", param: { name: "id", schema: { type: "string" } },
    responses: { 200: { description: "The order", schema: Order }, 404: { description: "No such order", schema: Problem } },
    handler: (id) => (id === "ord_1" ? { status: 200, body: { id, status: "open", total: 4999 } } : { status: 404, body: { code: "not_found" } }),
  },
  {
    operationId: "getLatestOrder", path: "/customers/{id}/latest-order", param: { name: "id", schema: { type: "string" } },
    responses: { 200: { description: "Their newest order", schema: Order } },
    // Someone changed this handler and forgot the contract: wrong type, missing field, leaked field
    handler: () => ({ status: 200, body: { id: "ord_2", total: "4999", supplier_cost: 1200 } }),
  },
];

// Use 1: generate the document
const openapi = {
  openapi: "3.1.0",
  info: { title: "Orders", version: "1.0.0" },
  paths: Object.fromEntries(operations.map((op) => [op.path, {
    get: {
      operationId: op.operationId,
      parameters: [{ name: op.param.name, in: "path", required: true, schema: op.param.schema }],
      responses: Object.fromEntries(Object.entries(op.responses).map(([status, r]) =>
        [status, { description: r.description, content: { "application/json": { schema: r.schema } } }])),
    },
  }])),
};
console.log(JSON.stringify(openapi.paths["/orders/{id}"].get.responses[404]));

// Use 2: serve the same table
const server = http.createServer((req, res) => {
  if (req.url === "/openapi.json") return void res.end(JSON.stringify(openapi));
  for (const op of operations) {
    const m = new RegExp(`^${op.path.replace(/\{\w+\}/, "([^/]+)")}$`).exec(req.url!);
    if (m) { const r = op.handler(m[1]); return void res.writeHead(r.status).end(JSON.stringify(r.body)); }
  }
  res.writeHead(404).end();
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;

// Use 3: a contract test that knows only the published document
const doc = (await (await fetch(`${base}/openapi.json`)).json()) as typeof openapi;
async function contractTest(path: string, value: string): Promise<string[]> {
  const res = await fetch(base + path.replace(/\{\w+\}/, value));
  const spec = doc.paths[path].get.responses[res.status];
  return spec ? check(spec.content["application/json"].schema, await res.json()) : [`status ${res.status} is not documented`];
}
assert.deepEqual(await contractTest("/orders/{id}", "ord_1"), []);
assert.deepEqual(await contractTest("/orders/{id}", "unknown"), []); // the error response honours the contract too
const drift = await contractTest("/customers/{id}/latest-order", "7");
console.log("getLatestOrder answered 200, but breaks its contract:");
drift.forEach((d) => console.log("  -", d));
assert.equal(drift.length, 3);
server.close();
server.closeAllConnections();

/**
 * Broken object-level authorization (IDOR): exploited, then fixed.
 * Run: npx tsx 02-authentication-authorization/01-authn-vs-authz/code/idor.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type User = { id: number; accountId: string; role: "member" | "admin" };
const tokens: Record<string, User> = {
  "ada-token": { id: 1, accountId: "acme", role: "member" },
  "eve-token": { id: 2, accountId: "evil", role: "member" },
};
const invoices = [
  { id: 101, accountId: "acme", total: 4200 },
  { id: 102, accountId: "acme", total: 99 },
  { id: 103, accountId: "evil", total: 5 },
];

type Policy = "public" | "member" | "admin";
type Route = { path: RegExp; policy: Policy; run: (user: User | null, id: number) => unknown };
const routes: Route[] = [];
function route(path: RegExp, policy: Policy | undefined, run: Route["run"]) {
  if (!policy) throw new Error(`route ${path} has no policy`); // deny by default: forgetting is a crash, not a hole
  routes.push({ path, policy, run });
}

route(/^\/health$/, "public", () => ({ ok: true }));
// Checks WHO you are, but not whether this invoice is yours
route(/^\/v1\/invoices\/(\d+)$/, "member", (_user, id) => invoices.find((i) => i.id === id));
// Ownership is part of the lookup
route(/^\/v2\/invoices\/(\d+)$/, "member", (user, id) => invoices.find((i) => i.id === id && i.accountId === user!.accountId));
route(/^\/admin\/stats$/, "admin", () => ({ invoices: invoices.length }));
assert.throws(() => route(/^\/forgotten$/, undefined, () => "secret"), /no policy/);

const server = http.createServer((req, res) => {
  for (const r of routes) {
    const m = r.path.exec(req.url!);
    if (!m) continue;
    const user = tokens[/^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1] ?? ""] ?? null;
    if (r.policy !== "public" && !user) return void res.writeHead(401, { "WWW-Authenticate": "Bearer" }).end(); // who are you?
    if (r.policy === "admin" && user!.role !== "admin") return void res.writeHead(403).end(); // I know you, and no
    const body = r.run(user, Number(m[1]));
    return void (body ? res.end(JSON.stringify(body)) : res.writeHead(404).end()); // the same answer for "missing" and "not yours"
  }
  res.writeHead(404).end();
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;
const get = async (path: string, token?: string) => {
  const r = await fetch(base + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: r.status, body: await r.text() };
};

assert.equal((await get("/health")).status, 200);
assert.equal((await get("/v1/invoices/101")).status, 401); // authentication works in both versions
assert.equal((await get("/admin/stats", "ada-token")).status, 403);

// Eve is logged in with her own valid account and simply counts upwards
for (const version of ["v1", "v2"]) {
  const stolen: string[] = [];
  for (let id = 100; id < 110; id++) {
    const r = await get(`/${version}/invoices/${id}`, "eve-token");
    if (r.status === 200 && !r.body.includes('"evil"')) stolen.push(r.body);
  }
  console.log(`${version}: Eve read ${stolen.length} invoices belonging to acme`, stolen.join(" "));
  assert.equal(stolen.length, version === "v1" ? 2 : 0);
}
assert.equal((await get("/v2/invoices/101", "ada-token")).status, 200); // the owner is unaffected
server.close();
server.closeAllConnections();

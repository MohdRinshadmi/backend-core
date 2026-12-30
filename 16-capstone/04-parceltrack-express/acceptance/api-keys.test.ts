/** Milestone M2: keys, scopes, rotation. The last test needs the shipments of M3 and the webhooks of M7. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  expectFields, KEY_FIELDS, MERCHANT_SCOPES, newEndpoint, newKey, newMerchant, newShipment, operatorKey, secondReplica, startReceiver, tryNewKey, whoAmI, type ApiKey, type Scope,
} from "./helpers.ts";

before(() => requireService());
const keysOf = (apiKey: string) => collectPages<ApiKey>("/v2/api-keys", { apiKey });
const rotate = (apiKey: string, id: string, json: object = {}) => api.post(`/v2/api-keys/${id}/rotate`, { apiKey, json });

describe("merchants", () => {
  it("M2: get a first key with all scopes", async () => {
    const name = uniq("Shop");
    const res = await api.post("/v2/merchants", { apiKey: operatorKey(), json: { name } });
    expectStatus(res, 201);
    expectFields(res.body.merchant, "id name rate_limit created_at");
    assert.deepEqual(res.body.merchant.rate_limit, { per_second: 50, burst: 100 });
    expectFields(res.body.api_key, `${KEY_FIELDS} key`);
    assert.deepEqual([...res.body.api_key.scopes].sort(), [...MERCHANT_SCOPES].sort());
    const me = await whoAmI(res.body.api_key.key);
    expectStatus(me, 200);
    expectFields(me.body, "account api_key rate_limit");
    assert.deepEqual(me.body.account, { id: res.body.merchant.id, name, type: "merchant" });
  });

  it("M2: are created only by the operator", async () => {
    const m = await newMerchant();
    expectProblem(await api.post("/v2/merchants", { apiKey: m.key, json: { name: "Mine" } }), 403, "insufficient_scope");
    assert.equal((await whoAmI(operatorKey())).body.account.type, "operator");
  });
});

describe("a key", () => {
  it("M2: is shown once and never again", async () => {
    const m = await newMerchant();
    const created = await newKey(m.key, ["shipments:read"]);
    assert.match(created.key, /^ptk_[A-Za-z0-9]+_[A-Za-z0-9]{32,}$/);
    assert.ok(created.key.startsWith(`${created.prefix}_`), "prefix is the public part of the key");
    const res = await api.get("/v2/api-keys", { apiKey: m.key });
    expectStatus(res, 200);
    assert.equal(res.body.data[0].id, created.id, "the newest first");
    for (const k of res.body.data) expectFields(k, KEY_FIELDS);
    assert.ok(!res.text.includes(created.key.split("_").at(-1)!), "the list contains the secret part");
  });

  it("M2: is required, and wrong ones all get the same answer", async () => {
    const m = await newMerchant();
    const last = m.key.at(-1) === "A" ? "B" : "A";
    const answers = new Set<string>();
    for (const apiKey of [undefined, "", "nonsense", `ptk_${"a".repeat(8)}_${"b".repeat(43)}`, m.key.slice(0, -1) + last, `${m.key}A`, m.key.toUpperCase()]) {
      const p = expectProblem(await api.get("/v2/api-keys/current", apiKey === undefined ? {} : { apiKey }), 401, "unauthenticated");
      answers.add(`${p.title} ${p.detail ?? ""}`);
    }
    assert.equal(answers.size, 1, `the answers tell an attacker something: ${[...answers].join(" | ")}`);
  });

  it("M2: is not accepted in the URL", async () => {
    const m = await newMerchant();
    for (const name of ["api_key", "x-api-key", "key"]) expectProblem(await api.get(`/v2/api-keys/current?${name}=${m.key}`), 401, "unauthenticated");
  });

  it("M2: stops working when it expires", async () => {
    const m = await newMerchant();
    const k = await newKey(m.key, ["shipments:read"], { expires_at: new Date(Date.now() + 2000).toISOString() });
    expectStatus(await whoAmI(k.key), 200);
    await sleep(2500);
    expectProblem(await whoAmI(k.key), 401, "unauthenticated");
    expectInvalid(await tryNewKey(m.key, ["shipments:read"], { expires_at: "2020-01-01T00:00:00Z" }), "expires_at");
  });

  it("M2: stops working at once when it is revoked", async () => {
    const m = await newMerchant();
    const k = await newKey(m.key, ["shipments:read"]);
    for (let i = 0; i < 5; i++) expectStatus(await whoAmI(k.key), 200); // fills a cache, if there is one
    expectStatus(await api.delete(`/v2/api-keys/${k.id}`, { apiKey: m.key }), 204);
    expectProblem(await whoAmI(k.key), 401, "unauthenticated");
    expectProblem(await api.delete(`/v2/api-keys/${k.id}`, { apiKey: m.key }), 404, "not_found");
    assert.ok(!(await keysOf(m.key)).some((x) => x.id === k.id));
  });

  it("M2: stops working on the other replica, too", async (t) => {
    if (!secondReplica) return t.skip("BASE_URL_2 is not set");
    const m = await newMerchant();
    const k = await newKey(m.key, ["shipments:read"]);
    for (let i = 0; i < 5; i++) expectStatus(await whoAmI(k.key, secondReplica), 200);
    expectStatus(await api.delete(`/v2/api-keys/${k.id}`, { apiKey: m.key }), 204);
    expectProblem(await whoAmI(k.key, secondReplica), 401, "unauthenticated");
  });

  it("M2: remembers when it was last used", async () => {
    const m = await newMerchant();
    const k = await newKey(m.key, ["shipments:read"]);
    assert.equal(k.last_used_at, null);
    const before = Date.now();
    expectStatus(await whoAmI(k.key), 200);
    const found = await waitFor(async () => (await keysOf(m.key)).find((x) => x.id === k.id && x.last_used_at !== null), { what: "last_used_at" });
    assert.ok(Math.abs(Date.parse(found.last_used_at!) - before) < 60_000);
  });
});

describe("rotation", () => {
  it("M2: lets both keys work for a while", async () => {
    const m = await newMerchant();
    const old = await newKey(m.key, ["shipments:read", "webhooks:manage"]);
    const res = await rotate(m.key, old.id, { overlap_seconds: 2 });
    expectStatus(res, 201);
    assert.notEqual(res.body.id, old.id);
    assert.deepEqual([res.body.name, [...res.body.scopes].sort()], [old.name, [...old.scopes].sort()]);
    expectStatus(await whoAmI(old.key), 200);
    expectStatus(await whoAmI(res.body.key), 200);
    await sleep(2500);
    expectProblem(await whoAmI(old.key), 401, "unauthenticated");
    expectStatus(await whoAmI(res.body.key), 200);
  });

  it("M2: can end the old key at once, and never makes it live longer", async () => {
    const m = await newMerchant();
    const leaked = await newKey(m.key, ["shipments:read"]);
    expectStatus(await rotate(m.key, leaked.id, { overlap_seconds: 0 }), 201);
    expectProblem(await whoAmI(leaked.key), 401, "unauthenticated");
    const ending = await newKey(m.key, ["shipments:read"], { expires_at: new Date(Date.now() + 2000).toISOString() });
    expectStatus(await rotate(m.key, ending.id), 201);
    await sleep(2500);
    expectProblem(await whoAmI(ending.key), 401, "unauthenticated");
    expectInvalid(await rotate(m.key, m.keyId, { overlap_seconds: 604_801 }), "overlap_seconds");
  });
});

describe("scopes", () => {
  it("M2: cannot be extended by the key itself", async () => {
    const m = await newMerchant();
    const manager = await newKey(m.key, ["keys:manage"]);
    expectProblem(await tryNewKey(manager.key, ["shipments:read"]), 403, "scope_not_grantable");
    expectProblem(await rotate(manager.key, m.keyId), 403, "scope_not_grantable");
    for (const scope of ["scans:write", "merchants:write"] as Scope[]) expectProblem(await tryNewKey(m.key, [scope]), 403, "scope_not_grantable");
    const reader = await newKey(m.key, ["shipments:read"]);
    const p = expectProblem(await tryNewKey(reader.key, ["shipments:read"]), 403, "insufficient_scope");
    assert.match(p.detail ?? "", /keys:manage/, "say which scope is missing");
  });

  it("M2: keys of another account do not exist", async () => {
    const [a, b] = [await newMerchant(), await newMerchant()];
    expectProblem(await api.delete(`/v2/api-keys/${b.keyId}`, { apiKey: a.key }), 404, "not_found");
    expectProblem(await rotate(a.key, b.keyId), 404, "not_found");
    assert.ok(!(await keysOf(a.key)).some((k) => k.id === b.keyId));
    expectStatus(await whoAmI(b.key), 200);
  });

  it("M2: an account has at most 20 valid keys, also with parallel requests", async () => {
    const m = await newMerchant();
    const results = await Promise.all(Array.from({ length: 25 }, () => tryNewKey(m.key, ["shipments:read"])));
    assert.equal(results.filter((r) => r.status === 201).length, 19); // and the first one
    for (const r of results.filter((x) => x.status !== 201)) expectProblem(r, 409, "too_many_keys");
  });

  it("M7: every route asks for exactly its scope", async () => {
    const receiver = await startReceiver(Number(process.env.SCOPE_RECEIVER_PORT ?? 18103));
    try {
      const m = await newMerchant();
      const s = await newShipment(m);
      const e = await newEndpoint(m, receiver.inbox());
      const routes: [Scope, string, string][] = [
        ["shipments:read", "GET", "/v2/shipments"], ["shipments:read", "GET", `/v2/shipments/${s.id}`], ["shipments:read", "GET", `/v2/shipments/${s.id}/events`], ["shipments:read", "GET", "/v2/events"],
        ["shipments:read", "GET", "/v1/shipments"], ["shipments:read", "GET", `/v1/shipments/${s.id}`], ["shipments:read", "GET", `/v1/shipments/${s.id}/events`],
        ["shipments:write", "POST", "/v2/shipments"], ["shipments:write", "POST", "/v1/shipments"],
        ["webhooks:manage", "GET", "/v2/webhook-endpoints"], ["webhooks:manage", "POST", "/v2/webhook-endpoints"], ["webhooks:manage", "GET", `/v2/webhook-endpoints/${e.id}`],
        ["webhooks:manage", "PATCH", `/v2/webhook-endpoints/${e.id}`], ["webhooks:manage", "POST", `/v2/webhook-endpoints/${e.id}/rotate-secret`], ["webhooks:manage", "GET", "/v2/webhook-deliveries"],
        ["keys:manage", "GET", "/v2/api-keys"], ["keys:manage", "POST", "/v2/api-keys"],
      ];
      const call = (method: string, path: string, apiKey: string) => (method === "GET" ? api.get(path, { apiKey }) : method === "PATCH" ? api.patch(path, { apiKey, json: {} }) : api.post(path, { apiKey, json: {} }));
      const only = new Map<Scope, string>();
      for (const scope of MERCHANT_SCOPES) only.set(scope, (await newKey(m.key, [scope])).key);
      const stranger = await newMerchant();
      for (const [needed, method, path] of routes) {
        for (const scope of MERCHANT_SCOPES) {
          const res = await call(method, path, only.get(scope)!);
          if (scope === needed) assert.ok(![401, 403, 404].includes(res.status), `${method} ${path} with ${scope}: ${res.status}`);
          else expectProblem(res, 403, "insufficient_scope");
        }
        if (method === "GET" && (path.includes(s.id) || path.includes(e.id))) expectProblem(await call(method, path, stranger.key), 404, "not_found");
      }
      for (const path of ["/v2/scans", "/v2/merchants"]) expectProblem(await api.post(path, { apiKey: m.key, json: {} }), 403, "insufficient_scope");
      expectProblem(await api.delete(`/v2/webhook-endpoints/${e.id}`, { apiKey: stranger.key }), 404, "not_found");
    } finally {
      await receiver.close();
    }
  });
});

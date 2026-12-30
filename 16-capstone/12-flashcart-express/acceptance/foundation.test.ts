/** Milestone M1: the gateway, tokens, products and sales. */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, burst, collectPages, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, forgeHs256Jwt, nowSec, requireService, startWithEnv, statusCounts, tamperJwt, uniq, unsignedJwt } from "../../tools/acceptance-kit.ts";
import { Customer, expectFields, inSeconds, ISSUER, newProduct, newSale, newToken, ok, operator, PRODUCT_FIELDS, productInput, SALE_FIELDS, saleInput, TEST_JWK, type Order, type Product, type Sale } from "./helpers.ts";

const sam = new Customer();
before(() => requireService());

describe("the gateway", () => {
  it("reports health, readiness and version", async () => {
    assert.deepEqual(ok(await api.get("/healthz")), { status: "ok" });
    expectStatus(await api.get("/readyz"), 200);
    expectFields(ok(await api.get("/version")), "version revision");
  });

  it("shows nothing of the inside", async () => {
    for (const path of ["/metrics", "/internal/reservations", "/inventory", "/payments", "/docs"]) expectProblem(await sam.get(path), 404, "not_found");
    // What the gateway tells the services behind it must never come from outside.
    const spoofed = await api.get("/orders", { headers: { "x-customer-id": sam.id, "x-user-id": sam.id, "x-internal-token": "yes" } });
    expectProblem(spoofed, 401, "unauthenticated");
  });

  it("echoes a valid request ID, replaces an invalid one, and sends the baseline headers", async () => {
    const id = uniq("req");
    const res = await api.get("/products", { headers: { "x-request-id": id } });
    assert.equal(res.headers.get("x-request-id"), id);
    expectBaselineHeaders(res);
    assert.notEqual((await api.get("/products", { headers: { "x-request-id": "not valid!" } })).headers.get("x-request-id"), "not valid!");
    const deep = await api.get("/sales/unknown", { headers: { "x-request-id": id } });
    assert.equal(expectProblem(deep, 404, "not_found").request_id, id, "an error of a service behind the gateway needs the same ID");
  });

  it("uses problem details for everything that goes wrong", async () => {
    expectProblem(await api.get("/nothing"), 404, "not_found");
    const wrong = await api.delete("/products");
    expectProblem(wrong, 405, "method_not_allowed");
    assert.match(wrong.headers.get("allow") ?? "", /GET/);
    const post = (body: string, type = "application/json") => sam.send("POST", "/orders", { body, headers: { "content-type": type }, idempotencyKey: uniq() });
    expectProblem(await post("{"), 400, "malformed_json");
    expectProblem(await post("<a/>", "application/xml"), 415, "unsupported_media_type");
    expectProblem(await post(JSON.stringify({ x: "y".repeat(20_000) })), 413, "payload_too_large");
  });

  it("limits the requests of one customer, and not of the others", async () => {
    const [greedy, calm] = [new Customer(), new Customer()];
    const results = await burst(400, () => greedy.get("/orders"));
    const counts = statusCounts(results);
    assert.ok((counts["200"] ?? 0) > 0 && (counts["429"] ?? 0) > 0, `400 requests at once must give some 200 and some 429, and not ${JSON.stringify(counts)}`);
    assert.deepEqual(Object.keys(counts).sort(), ["200", "429"]);
    const refused = results.flatMap((r) => (r.status === "fulfilled" && r.value.status === 429 ? [r.value] : []))[0]!;
    expectProblem(refused, 429, "rate_limited");
    assert.ok(Number(refused.headers.get("retry-after")) >= 1);
    expectStatus(await calm.get("/orders"), 200);
  });

  it("refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const r = await startWithEnv(config.appStartCmd, { AUTH_JWKS: undefined, RATE_LIMIT_PER_SECOND: "many" });
    assert.ok(!r.timedOut, "the process must stop by itself");
    assert.notEqual(r.exitCode, 0);
    for (const name of ["AUTH_JWKS", "RATE_LIMIT_PER_SECOND"]) assert.ok(r.output.includes(name), `the message must name ${name}`);
  });
});

describe("tokens", () => {
  it("are checked completely", async () => {
    expectStatus(await sam.get("/orders"), 200);
    const claims = { iss: ISSUER, aud: "flashcart", sub: sam.id, iat: nowSec(), exp: nowSec() + 600 };
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const wrong: Record<string, string | undefined> = {
      "no token": undefined, nonsense: "abc", "another customer in an old token": tamperJwt(sam.token, { sub: "somebody" }), "alg none": unsignedJwt(sam.token),
      "a public key used as a secret": forgeHs256Jwt(claims, JSON.stringify(TEST_JWK), { kid: TEST_JWK.kid }), "another issuer": newToken(sam.id, { iss: "https://evil.test" }),
      "for another service": newToken(sam.id, { aud: "warehouse" }), "too old": newToken(sam.id, { iat: nowSec() - 7200, exp: nowSec() - 60 }), "without an end": newToken(sam.id, { exp: undefined }),
      "without a customer": newToken(sam.id, { sub: undefined }), "another key": newToken(sam.id, {}, {}, privateKey), "an unknown key ID": newToken(sam.id, {}, { kid: "unknown" }),
    };
    for (const [what, token] of Object.entries(wrong)) {
      const res = await api.get("/orders", { token });
      expectProblem(res, 401, "unauthenticated");
      assert.match(res.headers.get("www-authenticate") ?? "", /^Bearer/, what);
    }
  });

  it("of customers do not open the doors of operators", async () => {
    const input = productInput();
    expectProblem(await sam.post("/operations/products", input), 401, "unauthenticated");
    expectProblem(await api.post("/operations/products", { apiKey: "wrong", json: input }), 401, "unauthenticated");
    expectProblem(await sam.get("/operations/dead-letters"), 401, "unauthenticated");
  });

  it("never end up in the logs", async (t) => {
    const id = uniq("req");
    expectStatus(await sam.send("GET", "/orders", { headers: { "x-request-id": id } }), 200);
    await expectNotLogged(t, id, [sam.token, sam.token.split(".")[2]!]);
  });
});

describe("the shop", () => {
  it("shows its products, page by page", async () => {
    const mine = [await newProduct(), await newProduct(), await newProduct()];
    expectFields(mine[0], PRODUCT_FIELDS);
    assert.deepEqual(ok(await api.get<Product>(`/products/${mine[0]!.id}`)), mine[0]);
    const first = ok(await api.get<{ data: Product[]; next_cursor: string }>("/products?limit=2"));
    assert.deepEqual(first.data.map((p) => p.id), [mine[2]!.id, mine[1]!.id]);
    const second = ok(await api.get<{ data: Product[] }>(`/products?limit=2&cursor=${encodeURIComponent(first.next_cursor)}`));
    assert.equal(second.data[0]!.id, mine[0]!.id);
    expectProblem(await api.get("/products?limit=101"), 422, "validation_failed");
    expectProblem(await api.get("/products?cursor=abc"), 422, "invalid_cursor");
    expectProblem(await api.get("/products?colour=red"), 422, "unsupported_filter");
    assert.deepEqual(await collectPages<Order>("/orders", { token: new Customer().token }), []);
  });

  it("plans sales", async () => {
    const [live, later] = [await newSale(), await newSale({ starts_at: inSeconds(3600), ends_at: inSeconds(7200) })];
    expectFields(live, SALE_FIELDS);
    assert.deepEqual(ok(await api.get<Sale>(`/sales/${live.id}`)), live);
    assert.deepEqual([live.status, later.status], ["live", "upcoming"]);
    assert.ok(!JSON.stringify(live).includes("quantity"), "nobody outside needs to know how many pieces there are");
  });

  it("reports every invalid field at once", async () => {
    expectInvalid(await operator.post("/products", { name: "", description: 5, price: { amount_minor: 9.5, currency: "euro" }, colour: "red" }), "name", "description", "price.amount_minor", "price.currency", "colour");
    const product = await newProduct();
    expectInvalid(await operator.post("/sales", saleInput(product.id, { quantity: 0, limit_per_customer: 11, admissions_per_second: 0, starts_at: "tomorrow" })), "quantity", "limit_per_customer", "admissions_per_second", "starts_at");
    expectInvalid(await operator.post("/sales", saleInput(product.id, { starts_at: inSeconds(60), ends_at: inSeconds(30) })), "ends_at");
    expectInvalid(await operator.post("/sales", saleInput("unknown")), "product_id");
  });
});

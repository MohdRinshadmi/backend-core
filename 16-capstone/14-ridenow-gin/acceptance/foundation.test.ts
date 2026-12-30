/** Milestone M1: the edge, tokens, drivers and prices. */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { api, burst, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, forgeHs256Jwt, nowSec, requireService, startWithEnv, statusCounts, tamperJwt, uniq, unsignedJwt } from "../../tools/acceptance-kit.ts";
import { Car, expectFields, from, hangUp, ISSUER, metres, newCity, newToken, ok, operator, QUOTE_FIELDS, Rider, TEST_JWK, type Driver, type Quote, type VehicleClass } from "./helpers.ts";

const [rider, driver] = [new Rider(), new Car()];
before(() => requireService());
after(hangUp);

describe("the edge", () => {
  it("runs in more than one copy, and says which one answers", async () => {
    assert.deepEqual(ok(await api.get("/healthz")), { status: "ok" });
    expectStatus(await api.get("/readyz"), 200);
    const answers = await Promise.all(Array.from({ length: 40 }, () => api.get("/version", { headers: { connection: "close" } })));
    for (const a of answers) expectFields(ok(a), "version revision instance");
    assert.ok(new Set(answers.map((a) => a.body.instance)).size >= 2, "only one pod answers");
  });

  it("shows nothing of the inside", async () => {
    for (const path of ["/metrics", "/debug/pprof/", "/ridenow.v1.LocationsService/LocateDriver", "/internal"]) expectProblem(await rider.get(path), 404, "not_found");
    expectProblem(await api.get("/rides", { headers: { "x-user-id": rider.id, "x-role": "rider" } }), 401, "unauthenticated");
  });

  it("echoes a valid request ID, and sends the baseline headers", async () => {
    const id = uniq("req");
    const res = await rider.send("GET", "/rides", { headers: { "x-request-id": id } });
    assert.equal(res.headers.get("x-request-id"), id);
    expectBaselineHeaders(res);
    assert.equal(expectProblem(await rider.send("GET", "/rides/unknown", { headers: { "x-request-id": id } }), 404, "not_found").request_id, id, "an error of a service behind the edge needs the same ID");
  });

  it("uses problem details for everything that goes wrong", async () => {
    expectProblem(await api.get("/nothing"), 404, "not_found");
    const wrong = await rider.send("DELETE", "/rides");
    expectProblem(wrong, 405, "method_not_allowed");
    assert.match(wrong.headers.get("allow") ?? "", /GET/);
    const post = (body: string, type = "application/json") => rider.send("POST", "/quotes", { body, headers: { "content-type": type } });
    expectProblem(await post("{"), 400, "malformed_json");
    expectProblem(await post("<a/>", "application/xml"), 415, "unsupported_media_type");
    expectProblem(await post(JSON.stringify({ x: "y".repeat(20_000) })), 413, "payload_too_large");
  });

  it("limits one person, and not the others", async () => {
    const [greedy, calm] = [new Rider(), new Rider()];
    const counts = statusCounts(await burst(400, () => greedy.get("/rides")));
    assert.deepEqual(Object.keys(counts).sort(), ["200", "429"], JSON.stringify(counts));
    expectStatus(await calm.get("/rides"), 200);
  });

  it("refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const r = await startWithEnv(config.appStartCmd, { AUTH_JWKS: undefined, HEARTBEAT_SECONDS: "often" });
    assert.ok(!r.timedOut, "the process must stop by itself");
    assert.notEqual(r.exitCode, 0);
    for (const name of ["AUTH_JWKS", "HEARTBEAT_SECONDS"]) assert.ok(r.output.includes(name), `the message must name ${name}`);
  });
});

describe("tokens", () => {
  it("are checked completely", async () => {
    expectStatus(await rider.get("/rides"), 200);
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const claims = { iss: ISSUER, aud: "ridenow", sub: rider.id, role: "rider", iat: nowSec(), exp: nowSec() + 300 };
    const as = (more: object, header: object = {}) => newToken(rider.id, { role: "rider", ...more }, header);
    const wrong: Record<string, string | undefined> = {
      "no token": undefined, nonsense: "abc", "a changed role": tamperJwt(rider.token, { role: "driver" }), "alg none": unsignedJwt(rider.token), "a public key used as a secret": forgeHs256Jwt(claims, JSON.stringify(TEST_JWK), { kid: TEST_JWK.kid }),
      "another issuer": as({ iss: "https://evil.test" }), "for another service": as({ aud: "billing" }), "too old": as({ iat: nowSec() - 400, exp: nowSec() - 100 }), "without an end": as({ exp: undefined }), "with a life of a day": as({ exp: nowSec() + 86_400 }),
      "without a person": as({ sub: undefined }), "without a role": as({ role: undefined }), "with an unknown role": as({ role: "admin" }), "an unknown key ID": as({}, { kid: "unknown" }), "another key": newToken(rider.id, { role: "rider" }, {}, privateKey),
    };
    for (const [what, token] of Object.entries(wrong)) {
      const res = await api.get("/rides", { token });
      assert.equal(res.status, 401, what);
      expectProblem(res, 401, "unauthenticated");
      assert.match(res.headers.get("www-authenticate") ?? "", /^Bearer/, what);
    }
  });

  it("open only the doors of their role", async () => {
    const p = newCity();
    expectProblem(await driver.get(`/drivers/nearby?lat=${p.lat}&lng=${p.lng}`), 403, "forbidden");
    expectProblem(await driver.post("/quotes", { pickup: p, destination: from(p, 1000, 0), vehicle_class: "standard" }), 403, "forbidden");
    expectProblem(await rider.get("/me/driver"), 403, "forbidden");
    expectProblem(await rider.post("/offers/unknown/acceptance"), 403, "forbidden");
    for (const path of ["/operations/shards", "/operations/invariants", "/operations/dead-letters"]) expectProblem(await rider.get(path), 401, "unauthenticated");
    expectStatus(await operator.get("/invariants"), 200);
  });

  it("never end up in the logs", async (t) => {
    const id = uniq("req");
    expectStatus(await rider.send("GET", "/rides", { headers: { "x-request-id": id } }), 200);
    await expectNotLogged(t, id, [rider.token, rider.token.split(".")[2]!]);
  });
});

describe("a driver", () => {
  it("has a name and a car", async () => {
    expectProblem(await driver.get("/me/driver"), 404, "not_found");
    const saved = await driver.register();
    assert.deepEqual(saved, { id: driver.id, display_name: driver.display_name, vehicle: driver.vehicle });
    assert.deepEqual(ok(await driver.get<Driver>("/me/driver")), saved);
    expectInvalid(await driver.send("PUT", "/me/driver", { json: { display_name: "", vehicle: { plate: "", model: "X", class: "rocket" }, rating: 5 } }), "display_name", "vehicle.plate", "vehicle.class", "rating");
  });
});

describe("a price", () => {
  const right = (q: Quote): number => { const km = (metres(q.pickup, q.destination) * 1.3) / 1000; return Math.max(500, (250 + 120 * km + 25 * km * 2) * (q.vehicle_class === "large" ? 1.5 : 1) * q.surge_multiplier); };
  it("follows the formula, and comes from the pricing service", async () => {
    const city = newCity();
    for (const [km, vehicle] of [[0.2, "standard"], [5, "standard"], [5, "large"], [38, "standard"]] as [number, VehicleClass][]) {
      const q = await rider.quote(city, vehicle, from(city, km * 1000, 0));
      expectFields(q, QUOTE_FIELDS);
      assert.equal(q.surge_multiplier, 1);
      assert.ok(Math.abs(q.price.amount_minor - right(q)) <= right(q) * 0.01, `${km} km, ${vehicle}: ${q.price.amount_minor} instead of ${Math.round(right(q))}`);
      assert.ok(Math.abs(q.distance_m - metres(q.pickup, q.destination) * 1.3) <= km * 13 + 1);
    }
  });

  it("needs places on this planet", async () => {
    expectInvalid(await rider.post("/quotes", { pickup: { lat: 91, lng: 0 }, destination: { lat: 1, lng: "2" }, vehicle_class: "bike", surge_multiplier: 1 }), "pickup.lat", "destination.lng", "vehicle_class", "surge_multiplier");
    expectInvalid(await rider.get("/drivers/nearby?lat=91&radius_m=9999999"), "lat", "lng", "radius_m");
  });
});

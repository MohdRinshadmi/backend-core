/** Milestone M1: a Go service that starts, fails and logs properly, with accounts, garages and keys. The tests marked M2 and M3 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, burst, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv, statusCounts, tamperJwt, uniq, unsignedJwt, waitFor, type ApiResponse,
} from "../../tools/acceptance-kit.ts";
import { expectFields, GARAGE_FIELDS, garageInput, newDriver, newGarage, newGateway, numbers, OCCUPANCY_FIELDS, ok, operator, OPERATOR_KEY, registration, SPOT_FIELDS, spotsOf, type Driver, type Garage, type GarageNearby } from "./helpers.ts";

let driver: Driver;
before(async () => { await requireService(); driver = await newDriver(); });

describe("operations", () => {
  it("M1: reports health, readiness and version", async () => {
    const [health, ready, version] = await Promise.all([api.get("/healthz"), api.get("/readyz"), api.get("/version")]);
    assert.deepEqual(ok(health), { status: "ok" });
    expectStatus(ready, 200);
    assert.ok(ok(version).version, "version must not be empty");
  });

  it("M1: echoes a valid request ID and replaces an invalid one", async () => {
    const id = uniq("req");
    assert.equal((await api.get("/healthz", { headers: { "x-request-id": id } })).headers.get("x-request-id"), id);
    const got = (await api.get("/healthz", { headers: { "x-request-id": "has space" } })).headers.get("x-request-id");
    assert.match(got ?? "", /^[A-Za-z0-9._-]{1,128}$/);
  });

  it("M1: sends the baseline headers on success and on errors", async () => {
    for (const path of ["/healthz", "/garages?latitude=0&longitude=0", "/me/reservations", "/no-such-page"]) expectBaselineHeaders(await api.get(path));
  });

  it("M1: refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, INGEST_WORKERS: "2O" });
    assert.equal(res.timedOut, false, "the service kept running without DATABASE_URL");
    assert.notEqual(res.exitCode, 0);
    assert.match(res.output, /DATABASE_URL/i);
    assert.match(res.output, /INGEST_WORKERS/i, "report all problems together, not only the first");
  });

  it("M1: shows how the connection pool is doing", async () => {
    const samples = await scrapeMetrics();
    const max = metricSum(samples, "db_pool_connections", { state: "max" });
    assert.ok(max > 0 && metricSum(samples, "db_pool_connections", { state: "in_use" }) <= max);
    assert.ok(metricSum(samples, "db_pool_connections", { state: "idle" }) >= 0 && metricSum(samples, "db_pool_wait_seconds_total") >= 0);
  });
});

describe("errors", () => {
  it("M1: uses problem details for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    expectProblem(await api.get("/healthz/"), 404, "not_found"); // Gin redirects this unless you tell it not to
    const res = await api.delete("/healthz");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bGET\b/);
  });

  it("M1: refuses 2 MB before it looks at the key, and still answers with the request ID", async () => {
    const id = uniq("req");
    const res = await api.post("/telemetry/batches", { body: "x".repeat(2 * 1024 * 1024), headers: { "content-type": "application/json", "x-request-id": id } });
    assert.equal(expectProblem(res, 413, "payload_too_large").request_id, id);
    expectProblem(await operator.post("/garages", garageInput({ name: "x".repeat(70_000) })), 413, "payload_too_large");
  });

  it("M1: tells broken JSON, two documents and wrong media types apart", async () => {
    const send = (body: string | Uint8Array<ArrayBuffer>, type?: string) => api.post("/garages", { apiKey: OPERATOR_KEY, body, ...(type ? { headers: { "content-type": type } } : {}) });
    for (const body of ['{"name": ', "", '{"name": "a"} {"name": "b"}']) expectProblem(await send(body, "application/json"), 400, "malformed_json");
    expectProblem(await send("name=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
    expectProblem(await send(new Uint8Array([123, 125])), 415, "unsupported_media_type"); // bytes without a Content-Type
  });

  it("M1: reports every invalid field at once, also inside of lists", async () => {
    const broken = garageInput({ name: "", latitude: 91, longitude: "7.1", levels: [{ name: "P1", spots: 0 }, { name: "", spots: 1.5, color: "red" }], open: true });
    expectInvalid(await operator.post("/garages", broken), "name", "latitude", "longitude", "levels[0].spots", "levels[1].name", "levels[1].spots", "levels[1].color", "open");
    const { name, latitude, longitude } = garageInput();
    expectInvalid(await operator.post("/garages", { name }), "latitude", "longitude", "levels");
    expectInvalid(await operator.post("/garages", { name, latitude, longitude, levels: [{ name: "P1", spots: 1 }, { name: "P1", spots: 1 }] }), "levels[1].name");
    expectInvalid(await operator.post("/garages", { name, latitude, longitude, levels: Array.from({ length: 5 }, (_, i) => ({ name: `P${i}`, spots: 401 })) }), "levels");
    for (const limit of ["0", "101", "ten", ""]) expectInvalid(await driver.get(`/me/reservations?limit=${limit}`), "limit");
    expectProblem(await driver.get("/me/reservations?cursor=made-up"), 422, "invalid_cursor");
  });
});

describe("accounts and keys", () => {
  it("M1: are unique by email, without regard to capital letters", async () => {
    const json = registration();
    expectFields(ok(await api.post("/auth/register", { json }), 201), "id email display_name created_at");
    expectProblem(await api.post("/auth/register", { json: { ...json, email: json.email.toUpperCase() } }), 409, "email_taken");
    expectInvalid(await api.post("/auth/register", { json: { email: "nobody", password: "short", display_name: "", role: "admin" } }), "email", "password", "display_name", "role");
  });

  it("M1: cannot be guessed for ever", async () => {
    const json = registration();
    expectStatus(await api.post("/auth/register", { json }), 201);
    const login = (email: string) => api.post("/auth/login", { json: { email, password: "wrong password" } });
    const [known, unknown] = [expectProblem(await login(json.email), 401, "invalid_credentials"), expectProblem(await login(`x${json.email}`), 401, "invalid_credentials")];
    assert.deepEqual([known.title, known.detail], [unknown.title, unknown.detail]);
    const counts = statusCounts(await burst(15, () => login(json.email)));
    assert.ok((counts["429"] ?? 0) >= 4, `16 wrong passwords for one address: ${JSON.stringify(counts)}`);
  });

  it("M1: need a real token", async () => {
    for (const token of [undefined, "hello", tamperJwt(driver.token, { sub: uniq("somebody") }), unsignedJwt(driver.token)]) {
      expectProblem(await api.get("/me/reservations", token ? { token } : {}), 401, "unauthenticated");
    }
  });

  it("M3: open only their own doors", async () => {
    const garage = await newGarage();
    const gateway = await newGateway(garage.id);
    const batch = { readings: [{ spot_id: "x", occupied: true, recorded_at: new Date().toISOString() }] };
    // What an operator may do, with everything that is not the operator's key.
    for (const [method, path] of [["POST", "/garages"], ["POST", `/garages/${garage.id}/gateways`], ["DELETE", `/gateways/${gateway.id}`], ["GET", `/garages/${garage.id}/usage`], ["GET", "/operations/partitions"]] as const) {
      const json = method === "POST" ? { json: { name: "x" } } : {};
      const call = (more: object) => api[method.toLowerCase() as "get" | "post" | "delete"](path, { ...json, ...more });
      expectProblem(await call({}), 401, "unauthenticated");
      expectProblem(await call({ token: driver.token }), 401, "unauthenticated");
      expectProblem(await call({ apiKey: `${OPERATOR_KEY}x` }), 401, "unauthenticated");
      expectProblem(await call({ apiKey: gateway.key }), 403, "not_allowed");
    }
    expectProblem(await api.post("/telemetry/batches", { json: batch }), 401, "unauthenticated");
    expectProblem(await api.post("/telemetry/batches", { json: batch, apiKey: OPERATOR_KEY }), 403, "not_allowed");
    expectProblem(await api.post("/reservations", { json: { garage_id: garage.id }, apiKey: OPERATOR_KEY }), 401, "unauthenticated");
  });

  it("M2: can be taken away from a gateway", async () => {
    const garage = await newGarage();
    const [old, fresh] = [await newGateway(garage.id), await newGateway(garage.id)];
    assert.notEqual(old.key, fresh.key);
    const batch = [{ spot_id: (await spotsOf(garage.id))[0]!.id, occupied: false, recorded_at: new Date().toISOString() }];
    expectStatus(await old.send(batch), 200); // now the key may be in a cache
    for (let i = 0; i < 2; i++) expectStatus(await operator.delete(`/gateways/${old.id}`), 204);
    expectProblem(await operator.delete(`/gateways/${uniq("gateway")}`), 404, "not_found");
    const res = await waitFor<ApiResponse>(async () => { const r = await old.send(batch); return r.status !== 200 && r; }, { timeoutMs: 6_000, intervalMs: 250, what: "the deleted key to stop working within 5 s" });
    expectProblem(res, 401, "unauthenticated");
    expectStatus(await fresh.send(batch), 200);
  });
});

describe("garages", () => {
  it("M1: begin with spots that nobody knows anything about", async () => {
    const garage = await newGarage({ levels: [{ name: "P2", spots: 2 }, { name: "P1", spots: 11 }] });
    expectFields(garage, GARAGE_FIELDS);
    expectFields(garage.occupancy, OCCUPANCY_FIELDS);
    assert.deepEqual([garage.occupancy.total, numbers(garage.occupancy)], [13, { free: 0, occupied: 0, reserved: 0, unknown: 13 }]);
    const spots = await spotsOf(garage.id);
    expectFields(spots[0], SPOT_FIELDS);
    assert.deepEqual(spots.map((s) => s.level), [...Array(2).fill("P2"), ...Array(11).fill("P1")], "levels keep the order in which they were sent");
    assert.equal(new Set(spots.map((s) => s.label)).size, 13);
    assert.ok(spots.every((s) => s.status === "unknown" && s.last_reading_at === null && s.garage_id === garage.id));
    const labels = spots.slice(2).map((s) => s.label);
    assert.deepEqual(labels, [...labels].sort((a, b) => a.localeCompare(b, "en", { numeric: true })), "number 10 comes after number 9");
  });

  it("M1: are found by distance, page by page, also across the 180th meridian", async () => {
    // 0.001 degrees of latitude are about 111 m. At 60 degrees north, 0.001 degrees of longitude are about half of it.
    const base = { latitude: 60 + Math.random() / 10, longitude: 179.9995 };
    const places = [{ dLat: 0, lng: 179.9995 }, { dLat: 0.002, lng: 179.9995 }, { dLat: 0, lng: -179.9995 }, { dLat: 0.02, lng: 179.9995 }];
    const made: Garage[] = [];
    for (const p of places) made.push(await newGarage({ latitude: base.latitude + p.dLat, longitude: p.lng }));
    const search = async (query: string) => {
      const found: GarageNearby[] = [];
      for (let cursor: string | null = ""; cursor !== null;) {
        const res: { data: GarageNearby[]; next_cursor: string | null } = ok(await api.get(`/garages?latitude=${base.latitude}&longitude=${base.longitude}${query}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`));
        found.push(...res.data);
        cursor = res.next_cursor;
      }
      return found.filter((g) => made.some((m) => m.id === g.id));
    };
    const near = await waitFor(async () => { const f = await search("&radius_m=1000&limit=1"); return f.length === 3 && f; }, { what: "three garages within 1000 m" });
    assert.deepEqual(near.map((g) => g.id), [made[0]!.id, made[2]!.id, made[1]!.id]);
    expectFields(near[0], `${GARAGE_FIELDS} distance_m`);
    for (const [i, metres] of [0, 55.5, 222.4].entries()) assert.ok(Math.abs(near[i]!.distance_m - metres) <= 3, `expected about ${metres} m, got ${near[i]!.distance_m}`);
    assert.equal((await search("&radius_m=5000")).length, 4);
    assert.equal((await search("&radius_m=5000&min_free=1")).length, 0, "no sensor has reported a free spot");
    expectInvalid(await api.get("/garages?latitude=NaN&radius_m=20001"), "latitude", "longitude", "radius_m");
  });
});

describe("logs", () => {
  it("M2: never contain a key, a token or an email address", async (t) => {
    const garage = await newGarage();
    const gateway = await newGateway(garage.id);
    const id = uniq("req");
    expectStatus(await api.post("/telemetry/batches", { apiKey: gateway.key, headers: { "x-request-id": id }, json: { readings: [] } }), 422);
    await expectNotLogged(t, id, [gateway.key, OPERATOR_KEY, driver.token, driver.email]);
  });
});

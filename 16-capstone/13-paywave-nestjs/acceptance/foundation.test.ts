/** Milestone M1: accounts, sessions, and three kinds of keys that open three kinds of doors. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, config, env, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, requireService, startWithEnv, uniq, uniqEmail } from "../../tools/acceptance-kit.ts";
import { accountInput, depositInput, expectFields, ME_FIELDS, newPerson, newPhone, ok, operator, PASSWORD, percentile, sendDeposit, type Me, type Person } from "./helpers.ts";

let ann: Person;
before(async () => { await requireService(); ann = await newPerson({ display_name: "Ann Author" }); });
const login = (email: string, password: string) => api.post("/auth/login", { json: { email, password }, timeoutMs: 20_000 });

describe("the door", () => {
  it("reports health, readiness and version", async () => {
    assert.deepEqual(ok(await api.get("/healthz")), { status: "ok" });
    expectStatus(await api.get("/readyz"), 200);
    expectFields(ok(await api.get("/version")), "version revision");
  });

  it("shows nothing of the inside", async () => {
    for (const path of ["/metrics", "/docs", "/graphql", "/commands", "/events", "/internal"]) expectProblem(await ann.get(path), 404, "not_found");
  });

  it("sends the baseline headers, HSTS, and the request ID", async () => {
    const id = uniq("req");
    const res = await api.get("/me", { headers: { "x-request-id": id } });
    assert.equal(expectProblem(res, 401, "unauthenticated").request_id, id);
    expectBaselineHeaders(res);
    assert.match(res.headers.get("strict-transport-security") ?? "", /max-age=\d{6,}/);
    assert.equal(res.headers.get("cache-control"), "no-store", "nobody may keep a copy of a balance");
  });

  it("uses problem details for everything that goes wrong", async () => {
    expectProblem(await api.get("/nothing"), 404, "not_found");
    expectProblem(await api.delete("/accounts"), 405, "method_not_allowed");
    const post = (body: string, type = "application/json") => api.post("/accounts", { body, headers: { "content-type": type } });
    expectProblem(await post("{"), 400, "malformed_json");
    expectProblem(await post("<a/>", "application/xml"), 415, "unsupported_media_type");
    expectProblem(await post(JSON.stringify({ x: "y".repeat(20_000) })), 413, "payload_too_large");
  });

  it("refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const r = await startWithEnv(config.appStartCmd, { OPERATOR_KEY_SHA256: undefined, SESSION_SECONDS: "long" });
    assert.ok(!r.timedOut, "the process must stop by itself");
    assert.notEqual(r.exitCode, 0);
    for (const name of ["OPERATOR_KEY_SHA256", "SESSION_SECONDS"]) assert.ok(r.output.includes(name), `the message must name ${name}`);
  });
});

describe("an account", () => {
  it("shows only the ends of a phone number", () => {
    expectFields(ann.me, ME_FIELDS);
    assert.deepEqual([ann.me.display_name, ann.me.email, ann.me.iban_masked], ["Ann Author", ann.input.email, null]);
    assert.deepEqual(ann.me.mfa, { totp: false, passkeys: 0, recovery_codes_left: 0 });
    assert.match(ann.me.phone_masked, /^\+49\*+\d{2}$/);
    assert.ok(ann.me.phone_masked.endsWith(ann.input.phone.slice(-2)));
  });

  it("reports every invalid field at once", async () => {
    expectInvalid(await api.post("/accounts", { json: { email: "x", password: "short", display_name: "", phone: "0151 123", role: "admin" } }), "email", "password", "display_name", "phone", "role");
  });

  it("exists once, and the answer does not say what is taken", async () => {
    const same = [accountInput({ email: ann.input.email.toUpperCase() }), accountInput({ phone: ann.input.phone })];
    const texts = await Promise.all(same.map(async (json) => expectProblem(await api.post("/accounts", { json, timeoutMs: 20_000 }), 409, "account_exists").detail));
    assert.equal(texts[0], texts[1]);
    // Ten at once
    const input = accountInput();
    const all = await Promise.all(Array.from({ length: 6 }, () => api.post<Me>("/accounts", { json: input, timeoutMs: 20_000 })));
    assert.deepEqual(all.map((r) => r.status).sort(), [201, 409, 409, 409, 409, 409]);
  });
});

describe("a session", () => {
  it("begins with the right password, and gives no hints with a wrong one", async () => {
    const res = await login(ann.input.email, PASSWORD);
    expectFields(ok(res), "access_token token_type expires_in");
    const [wrong, unknown] = [await login(ann.input.email, "not the password"), await login(uniqEmail("nobody"), "not the password")];
    assert.equal(expectProblem(wrong, 401, "invalid_credentials").detail, expectProblem(unknown, 401, "invalid_credentials").detail);
    const time = async (email: () => string) => { const ms: number[] = []; for (let i = 0; i < 5; i++) ms.push((await login(email(), "not the password")).ms); return percentile(ms, 50); };
    const known = await newPerson();
    const [a, b] = [await time(() => known.input.email), await time(() => uniqEmail("nobody"))];
    assert.ok(Math.max(a, b) < Math.min(a, b) * 3 + 20, `an unknown email takes ${Math.round(b)} ms, and a known one ${Math.round(a)} ms. This says who is a customer`);
  });

  it("ends when somebody signs out", async () => {
    const p = await newPerson();
    const old = p.token;
    await p.login();
    expectStatus(await api.post("/auth/logout", { token: old }), 204);
    expectProblem(await api.get("/me", { token: old }), 401, "unauthenticated");
    expectStatus(await p.get("/me"), 200);
  });

  it("cannot be guessed", async () => {
    const victim = await newPerson();
    for (let i = 0; i < 10; i++) expectProblem(await login(victim.input.email, `guess number ${i}`), 401, "invalid_credentials");
    const res = await login(victim.input.email, "guess number 11");
    expectProblem(res, 429, "rate_limited");
    assert.ok(Number(res.headers.get("retry-after")) >= 1);
    expectStatus(await victim.get("/me"), 200); // An attacker must not throw the victim out.
  });

  it("leaves nothing secret in the logs", async (t) => {
    const [id, secret] = [uniq("req"), uniq("password")];
    await api.post("/auth/login", { json: { email: ann.input.email, password: secret }, headers: { "x-request-id": id }, timeoutMs: 20_000 });
    await expectNotLogged(t, id, [secret, ann.token, ann.input.email, ann.input.phone]);
  });
});

describe("keys", () => {
  it("open only their own door", async () => {
    const [operatorKey, bankKey] = [env("OPERATOR_KEY", "only-for-acceptance-tests"), env("BANK_KEY", "only-for-the-acceptance-bank")];
    expectStatus(await operator.get("/projections"), 200);
    expectProblem(await api.get("/operations/projections", { apiKey: bankKey }), 401, "unauthenticated");
    expectProblem(await api.get("/operations/projections", { token: ann.token }), 401, "unauthenticated");
    expectProblem(await api.post("/bank/deposits", { apiKey: operatorKey, json: depositInput(ann, 100) }), 401, "unauthenticated");
    expectProblem(await api.get("/me", { apiKey: operatorKey }), 401, "unauthenticated");
    expectInvalid(await sendDeposit({ bank_reference: "", settlement_id: "x", wallet_id: "y", amount: { amount_minor: 1.5, currency: "USD" }, phone: newPhone() }), "bank_reference", "amount.amount_minor", "amount.currency", "phone");
  });
});

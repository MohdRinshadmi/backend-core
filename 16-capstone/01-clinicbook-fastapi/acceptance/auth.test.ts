/** Milestone M2: accounts, access tokens and rotating refresh tokens. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, burst, decodeJwt, env, expectNotLogged, expectProblem, expectStatus, forgeHs256Jwt, nowSec, requireService, resignJwt, sleep, statusCounts,
  tamperJwt, uniq, uniqEmail, unsignedJwt,
} from "../../tools/acceptance-kit.ts";
import { expectFields, login, newPatient, PASSWORD, refreshCookie, refreshWith } from "./helpers.ts";

before(() => requireService());
const tryLogin = (email: string, password: string) => api.post("/auth/login", { json: { email, password } });
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

describe("accounts", () => {
  it("registers a patient and never returns the password", async () => {
    const email = uniqEmail();
    const res = await api.post("/auth/register", { json: { email, password: PASSWORD, full_name: "Ada" } });
    expectStatus(res, 201);
    expectFields(res.body, "id email full_name role clinic_id created_at");
    assert.deepEqual([res.body.role, res.body.clinic_id, res.body.email], ["patient", null, email]);
  });

  it("treats email addresses as equal regardless of case, also in a race", async () => {
    const email = uniqEmail();
    const variants = [email, email.toUpperCase(), email.replace("user", "User")];
    const results = await burst(6, (i) => api.post("/auth/register", { json: { email: variants[i % 3], password: PASSWORD, full_name: "Ada" } }));
    assert.deepEqual(statusCounts(results), { "201": 1, "409": 5 });
    await login(email.toUpperCase());
  });

  it("answers the same for an unknown email and a wrong password", async () => {
    const known = await Promise.all([1, 2, 3].map(() => newPatient()));
    const [wrong, unknown]: [number[], number[]] = [[], []];
    for (let i = 0; i < 9; i++) {
      const a = await tryLogin(known[i % 3]!.user.email, "wrong password 123");
      const b = await tryLogin(uniqEmail("nobody"), "wrong password 123");
      const [pa, pb] = [expectProblem(a, 401, "invalid_credentials"), expectProblem(b, 401, "invalid_credentials")];
      assert.deepEqual([pa.title, pa.detail], [pb.title, pb.detail]);
      wrong.push(a.ms);
      unknown.push(b.ms);
    }
    // Skipping the hash for unknown accounts answers many times faster and reveals who has an account.
    assert.ok(median(unknown) > median(wrong) * 0.5, `unknown email: ${median(unknown).toFixed(0)} ms, wrong password: ${median(wrong).toFixed(0)} ms`);
  });
});

describe("access tokens", () => {
  it("lives at most 15 minutes and names issuer, audience and subject", async () => {
    const s = await newPatient();
    const { payload } = decodeJwt(s.token);
    assert.equal(payload.sub, s.user.id);
    assert.ok(payload.iss && payload.aud, "iss and aud are missing");
    assert.ok(payload.exp - nowSec() <= 900, "access tokens must be short-lived");
    assert.ok(!JSON.stringify(payload).includes(s.user.email), "no personal data in the token: anybody can read it");
  });

  it("refuses missing, foreign, tampered and unsigned tokens", async () => {
    const { token } = await newPatient();
    const attempts: Record<string, string | undefined> = {
      missing: undefined,
      garbage: "not-a-token",
      "tampered payload": tamperJwt(token, { role: "admin" }),
      "alg none": unsignedJwt(token),
      "foreign key": forgeHs256Jwt(decodeJwt(token).payload, "a-key-that-the-service-does-not-know"),
    };
    for (const [name, bad] of Object.entries(attempts)) {
      const res = await api.get("/me", bad === undefined ? {} : { token: bad });
      assert.equal(res.status, 401, `${name} token was answered with ${res.status}`);
      expectProblem(res, 401, "unauthenticated");
    }
  });

  it("refuses correctly signed tokens with wrong claims", async (t) => {
    const key = process.env.JWT_SIGNING_KEY;
    if (!key) return t.skip("JWT_SIGNING_KEY is not set");
    const pem = key.replaceAll("\\n", "\n");
    const { token } = await newPatient();
    expectStatus(await api.get("/me", { token: resignJwt(token, pem) }), 200); // the key is right
    const claims = { expired: { exp: nowSec() - 120 }, "other audience": { aud: "another-api" }, "other issuer": { iss: "https://evil.example" }, "no expiry": { exp: undefined } };
    for (const [name, change] of Object.entries(claims)) {
      const res = await api.get("/me", { token: resignJwt(token, pem, change) });
      assert.equal(res.status, 401, `token with ${name} was answered with ${res.status}`);
    }
  });
});

describe("refresh tokens", () => {
  it("come in a hardened cookie and not in the body", async () => {
    const { user } = await newPatient();
    const res = await tryLogin(user.email, PASSWORD);
    expectFields(res.body, "access_token token_type expires_in");
    const { value, attributes } = refreshCookie(res);
    for (const a of ["httponly", "secure", "samesite=strict", "path=/auth/refresh"]) assert.ok(attributes.includes(a), `cookie attribute ${a} is missing`);
    assert.ok(value.length >= 32, "the refresh token is too short to be unguessable");
  });

  it("rotate on every use", async () => {
    const s = await newPatient();
    const first = await refreshWith(s.refresh);
    expectStatus(first, 200);
    expectStatus(await api.get("/me", { token: first.body.access_token }), 200);
    const second = refreshCookie(first).value;
    assert.notEqual(second, s.refresh);
    expectStatus(await refreshWith(second), 200);
  });

  it("revoke the whole family when an old one is used again, but no other login", async () => {
    const s = await newPatient();
    const otherDevice = await login(s.user.email);
    const newest = refreshCookie(await refreshWith(s.refresh)).value;
    expectProblem(await refreshWith(s.refresh), 401, "invalid_refresh_token"); // the thief, or the user after the thief
    expectProblem(await refreshWith(newest), 401, "invalid_refresh_token");
    expectStatus(await refreshWith(otherDevice.refresh), 200);
  });

  it("let exactly one of 20 parallel refreshes win", async () => {
    const s = await newPatient();
    assert.deepEqual(statusCounts(await burst(20, () => refreshWith(s.refresh))), { "200": 1, "401": 19 });
  });

  it("end with logout", async () => {
    const s = await newPatient();
    expectStatus(await api.post("/auth/logout", { token: s.token }), 204);
    expectProblem(await refreshWith(s.refresh), 401, "invalid_refresh_token");
  });

  it("are refused when missing or unknown", async () => {
    expectProblem(await api.post("/auth/refresh"), 401, "invalid_refresh_token");
    expectProblem(await refreshWith(uniq("made-up")), 401, "invalid_refresh_token");
  });
});

describe("protection of the login", () => {
  it("locks an account after 5 failures, tells when to come back, and opens again", async (t) => {
    const [victim, neighbour] = await Promise.all([newPatient(), newPatient()]);
    for (let i = 0; i < 5; i++) expectProblem(await tryLogin(victim.user.email, "wrong password 123"), 401);
    const res = await tryLogin(victim.user.email, PASSWORD);
    expectProblem(res, 429, "too_many_attempts"); // even with the right password
    expectStatus(await tryLogin(neighbour.user.email, PASSWORD), 200);
    const wait = Number(res.headers.get("retry-after"));
    if (wait > Number(env("MAX_LOCK_WAIT_SECONDS", "30"))) return t.diagnostic(`did not wait ${wait} s for the lock to end. Set LOGIN_WINDOW_SECONDS=10 on the service`);
    await sleep(wait * 1000 + 500);
    expectStatus(await tryLogin(victim.user.email, PASSWORD), 200);
  });

  it("counts parallel guesses correctly", async () => {
    const victim = await newPatient();
    const counts = statusCounts(await burst(25, () => tryLogin(victim.user.email, "wrong password 123")));
    assert.ok((counts["401"] ?? 0) <= 5, `${counts["401"]} parallel guesses were checked, the limit is 5`);
    assert.equal((counts["401"] ?? 0) + (counts["429"] ?? 0), 25, JSON.stringify(counts));
  });

  it("keeps tokens out of the logs", async (t) => {
    const s = await newPatient();
    const id = uniq("req");
    expectStatus(await api.post("/auth/refresh", { headers: { cookie: `refresh_token=${s.refresh}`, "x-request-id": id } }), 200);
    await expectNotLogged(t, id, [s.refresh, s.token]);
  });
});

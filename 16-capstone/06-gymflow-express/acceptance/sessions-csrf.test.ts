/** Milestone M1: sessions in a cookie, and everything that a foreign website could try. The test marked M9 needs a clean restart. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, env, expectProblem, expectStatus, requireService, sleep } from "../../tools/acceptance-kit.ts";
import { bareGym, Browser, COOKIE, expectFields, newAccount, newBrowser, newMember, origin, PASSWORD, secondReplica, SESSION_FIELDS, sessionCookie, signIn, type Session } from "./helpers.ts";

const run = promisify(exec);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
let gymId: string;
before(async () => { await requireService(); gymId = (await bareGym()).gym.id; });

const signedIn = async (b: Browser, base = "") => (await b.get<Session>(`${base}/auth/session`)).body.user !== null;

describe("the cookie", () => {
  it("M1: is random, and only the browser can read it", async () => {
    const res = await api.get<Session>("/auth/session");
    expectStatus(res, 200);
    expectFields(res.body, SESSION_FIELDS);
    assert.deepEqual([res.body.user, res.body.mfa], [null, "not_needed"]);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    const cookie = sessionCookie(res);
    assert.ok(cookie, `${COOKIE} is missing. Some libraries do not send Secure cookies over plain HTTP`);
    for (const a of ["secure", "httponly", "samesite=lax", "path=/"]) assert.ok(cookie.attributes.includes(a), `the cookie needs ${a}`);
    assert.ok(!cookie.attributes.some((a) => a.startsWith("domain")), "__Host- cookies must not have a Domain");
    assert.ok(cookie.value.length >= 22, "the ID needs at least 128 random bits");
    assert.notEqual(sessionCookie(await api.get("/auth/session"))!.value, cookie.value);
  });

  it("M1: gets a new ID at login, and the old one is worthless", async () => {
    const user = await newAccount(gymId);
    const victim = await newBrowser();
    const attacker = victim.copy(); // knows the ID from before the login
    const res = await victim.post<Session>("/auth/login", { email: user.email, password: PASSWORD });
    expectStatus(res, 200);
    assert.deepEqual([res.body.user?.id, res.body.mfa], [user.id, "not_needed"]);
    assert.notEqual(victim.cookie, attacker.cookie, "the session ID did not change at login (session fixation)");
    assert.notEqual(res.body.csrf_token, attacker.csrf, "the CSRF token did not change at login");
    assert.equal(await signedIn(attacker), false);
    assert.equal(await signedIn(victim), true);
  });

  it("M1: is never accepted if the service did not create it", async () => {
    const attacker = Object.assign(new Browser(), { cookie: "chosen-by-the-attacker-0123456789" });
    await attacker.session();
    assert.notEqual(attacker.cookie, "chosen-by-the-attacker-0123456789");
    expectProblem(await api.get("/me/membership", { headers: { cookie: `${COOKIE}=chosen-by-the-attacker-0123456789` } }), 401, "unauthenticated");
    expectProblem(await api.get("/me/membership"), 401, "unauthenticated");
  });
});

describe("the end of a session", () => {
  it("M1: comes with the logout, on every instance, and not only in the browser", async () => {
    const { user, browser } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const other = await signIn(user.email);
    const copy = browser.copy();
    const res = await browser.post("/auth/logout");
    expectStatus(res, 204);
    assert.ok(sessionCookie(res), "the answer should remove the cookie");
    assert.equal(await signedIn(copy.copy()), false);
    if (secondReplica) assert.equal(await signedIn(copy.copy(), secondReplica), false);
    assert.equal(await signedIn(other), true, "the logout ended a session on another device");

    const third = await signIn(user.email);
    expectStatus(await other.post("/auth/logout-all"), 204);
    assert.equal(await signedIn(third), false);
  });

  it("M1: comes for all other devices when the password changes", async () => {
    const { user, browser } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const [phone, before] = [await signIn(user.email), browser.copy()];
    expectProblem(await browser.put("/auth/password", { current_password: "wrong password 1", new_password: "a new long password" }), 401, "invalid_credentials");
    const res = await browser.put<Session>("/auth/password", { current_password: PASSWORD, new_password: "a new long password" });
    expectStatus(res, 200);
    browser.use(res.body);
    assert.equal(await signedIn(browser), true);
    for (const b of [phone, before]) assert.equal(await signedIn(b), false);
    const login = await newBrowser();
    expectProblem(await login.post("/auth/login", { email: user.email, password: PASSWORD }), 401, "invalid_credentials");
  });

  it("M1: comes after a pause, and at the latest after a fixed time", { timeout: 60_000 }, async (t) => {
    if (process.env.SESSION_TEST !== "true") return t.skip("SESSION_TEST is not true. It needs a service with short sessions, see acceptance/README.md");
    const idle = Number(env("SESSION_IDLE_SECONDS")) * 1000;
    const absolute = Number(env("SESSION_ABSOLUTE_SECONDS")) * 1000;
    const { user } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const [quiet, busy] = [await signIn(user.email), await signIn(user.email)];
    const start = Date.now();
    while (Date.now() - start < idle + 1000) { await sleep(idle / 4); assert.equal(await signedIn(busy), true, "a session in use must not end"); }
    assert.equal(await signedIn(quiet), false, "a session without requests must end");
    while (Date.now() - start < absolute + 1000) { await sleep(idle / 4); if (Date.now() - start < absolute - 1000) assert.equal(await signedIn(busy), true); else await signedIn(busy); }
    assert.equal(await signedIn(busy), false, "a stolen session must not live for ever");
  });

  it("M9: does not come with a restart of the API", { timeout: 120_000 }, async (t) => {
    const cmd = process.env.API_RESTART_CMD;
    if (!cmd) return t.skip("API_RESTART_CMD is not set");
    const { browser } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    await run(cmd, { timeout: 60_000 });
    await requireService();
    assert.equal(await signedIn(browser), true);
  });
});

describe("requests from foreign websites", () => {
  it("M1: fail without the token of exactly this session", async () => {
    const { browser } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const stranger = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const tokens = { missing: undefined, empty: "", wrong: "x".repeat(browser.csrf!.length), "from another session": stranger.browser.csrf };
    for (const [what, csrf] of Object.entries(tokens)) {
      const forged = Object.assign(browser.copy(), { csrf });
      const res = await forged.post("/auth/logout-all");
      assert.equal(res.status, 403, `token ${what}`);
      expectProblem(res, 403, "csrf_failed");
    }
    // A form of a foreign page cannot send JSON, but it can send text that looks like it.
    const form = await api.post("/auth/logout-all", { body: '{"a":"="}', headers: { cookie: `${COOKIE}=${browser.cookie}`, "content-type": "text/plain" } });
    expectProblem(form, 403, "csrf_failed");
    assert.equal(await signedIn(browser), true);
    expectStatus(await browser.get("/me/membership"), 200); // reading needs no token
  });

  it("M1: fail with a foreign Origin, even with the right token", async () => {
    const { browser } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const from = (value: string) => browser.copy().post("/auth/logout", undefined, { headers: { origin: value } });
    for (const evil of ["https://evil.example", "null", `${origin()}.evil.example`, origin().replace("://", "://evil.")]) expectProblem(await from(evil), 403, "csrf_failed");
    assert.equal(await signedIn(browser), true);
    expectStatus(await from(CORS_ORIGIN), 204);
  });

  it("M1: cannot sign a visitor in to the attacker's account", async () => {
    const user = await newAccount(gymId);
    const json = { email: user.email, password: PASSWORD };
    expectProblem(await api.post("/auth/login", { json }), 403, "csrf_failed");
    const browser = Object.assign(await newBrowser(), { csrf: (await newBrowser()).csrf });
    expectProblem(await browser.post("/auth/login", json), 403, "csrf_failed");
  });

  it("M1: are not allowed to read answers, except from the configured origins", async () => {
    const { browser } = await newMember({ gym: { id: gymId, name: "", time_zone: "" } });
    const get = (from: string) => browser.get("/auth/session", { headers: { origin: from } });
    const good = await get(CORS_ORIGIN);
    assert.equal(good.headers.get("access-control-allow-origin"), CORS_ORIGIN);
    assert.equal(good.headers.get("access-control-allow-credentials"), "true");
    assert.match(good.headers.get("vary") ?? "", /\borigin\b/i);
    for (const evil of ["https://evil.example", "null", `${CORS_ORIGIN}.evil.example`]) assert.equal((await get(evil)).headers.get("access-control-allow-origin"), null);
    const preflight = await api.options("/auth/login", { headers: { origin: CORS_ORIGIN, "access-control-request-method": "POST", "access-control-request-headers": "content-type,x-csrf-token" } });
    expectStatus(preflight, 200, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), CORS_ORIGIN);
    assert.match(preflight.headers.get("access-control-allow-headers")?.toLowerCase() ?? "", /x-csrf-token/);
  });
});

describe("the login", () => {
  it("M1: does not tell whether an email address is known", async () => {
    const user = await newAccount(gymId);
    const [wrong, unknown]: [number[], number[]] = [[], []];
    const browser = await newBrowser();
    for (let i = 0; i < 9; i++) {
      const a = await browser.post("/auth/login", { email: user.email, password: "wrong password 1" });
      const b = await browser.post("/auth/login", { email: `nobody-${i}@example.test`, password: "wrong password 1" });
      const [pa, pb] = [expectProblem(a, 401, "invalid_credentials"), expectProblem(b, 401, "invalid_credentials")];
      assert.deepEqual([pa.title, pa.detail], [pb.title, pb.detail]);
      wrong.push(a.ms);
      unknown.push(b.ms);
    }
    assert.ok(median(unknown) > median(wrong) * 0.5, `unknown email: ${median(unknown).toFixed(0)} ms, wrong password: ${median(wrong).toFixed(0)} ms`);
  });

  it("M1: has a page that runs only its own script", async () => {
    const [a, b] = [await api.get("/login"), await api.get("/login")];
    expectStatus(a, 200);
    assert.match(a.headers.get("content-type") ?? "", /^text\/html\b/);
    assert.match(a.headers.get("cache-control") ?? "", /no-store/);
    const nonces = [a, b].map((res) => {
      const csp = res.headers.get("content-security-policy") ?? "";
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
      for (const d of [/frame-ancestors 'none'/, /base-uri 'none'/, /(default-src|object-src) 'none'/]) assert.match(csp, d);
      const nonce = csp.match(/script-src[^;]*'nonce-([^']+)'/)?.[1];
      assert.ok(nonce && nonce.length >= 22, "script-src needs a nonce with at least 128 random bits");
      const scripts = res.text.match(/<script\b[^>]*>/gi) ?? [];
      assert.ok(scripts.length > 0, "the page signs in with a script");
      for (const s of scripts) assert.ok(s.includes(`nonce="${nonce}"`), `${s} has no nonce`);
      assert.doesNotMatch(res.text, /\son\w+\s*=/i, "use addEventListener instead of onclick");
      return nonce;
    });
    assert.notEqual(nonces[0], nonces[1], "a nonce that repeats protects nobody");
  });
});

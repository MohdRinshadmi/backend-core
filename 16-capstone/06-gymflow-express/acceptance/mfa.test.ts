/** Milestone M2: a second factor for staff. The codes are calculated from the secret, like in an authenticator app. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { env, expectInvalid, expectProblem, expectStatus, requireService, sleep } from "../../tools/acceptance-kit.ts";
import { bareGym, classInput, enroll, newAccount, newGym, newMember, signIn, statuses, together, type Session } from "./helpers.ts";

const LOCK_MS = Number(env("MFA_LOCK_SECONDS", "3")) * 1000;
before(() => requireService());

describe("enrolling", () => {
  it("M2: comes before everything else that staff can do", async () => {
    const { user } = await bareGym();
    const staff = await signIn(user.email);
    assert.equal((await staff.session()).mfa, "enrollment_required");
    for (const res of [await staff.get("/members"), await staff.post("/classes", classInput(5)), await staff.get("/check-ins")]) expectProblem(res, 403, "mfa_required");

    const before = staff.copy();
    const { recoveryCodes } = await enroll(staff);
    assert.equal(new Set(recoveryCodes).size, 10);
    for (const c of recoveryCodes) assert.ok(c.replace(/[^A-Za-z0-9]/g, "").length >= 10, "a recovery code must be hard to guess");
    assert.notEqual(staff.cookie, before.cookie, "more rights need a new session ID");
    assert.equal((await staff.session()).mfa, "done");
    assert.equal((await before.session()).user, null, "the ID from before the enrolment still works");
    expectStatus(await staff.post("/classes", classInput(5)), 201);
    expectProblem(await staff.post("/auth/mfa/totp"), 409, "mfa_already_enrolled");
  });

  it("M2: needs proof that the app works", async () => {
    const { user } = await bareGym();
    const staff = await signIn(user.email);
    expectProblem(await staff.post("/auth/mfa/totp/confirm", { code: "123456" }), 409, "mfa_not_started");
    const start = await staff.post("/auth/mfa/totp");
    expectStatus(start, 200);
    assert.match(start.headers.get("cache-control") ?? "", /no-store/);
    assert.match(start.body.secret, /^[A-Z2-7]{32,}$/, "RFC 4226 recommends 160 bits");
    assert.ok(start.body.otpauth_uri.startsWith("otpauth://totp/") && start.body.otpauth_uri.includes(start.body.secret));
    expectInvalid(await staff.post("/auth/mfa/totp/confirm", { code: "12345" }), "code");
    // Not confirmed, so the next login does not ask for a code that nobody can calculate.
    assert.equal((await (await signIn(user.email)).session()).mfa, "enrollment_required");
  });

  it("M2: is only for staff", async () => {
    const { gym } = await bareGym();
    const { browser } = await newMember({ gym });
    expectProblem(await browser.post("/auth/mfa/totp"), 403, "insufficient_role");
  });
});

describe("signing in", () => {
  it("M2: gives almost no rights before the code", async () => {
    const g = await newGym();
    const staff = await signIn(g.user.email);
    assert.equal((await staff.session()).mfa, "code_required");
    expectProblem(await staff.get("/members"), 403, "mfa_required");
    expectProblem(await staff.post("/auth/mfa/totp"), 409, "mfa_already_enrolled"); // or a thief with the password could add a phone
    const before = staff.copy();
    const res = await staff.post<Session>("/auth/mfa/verify", { code: await g.app.code() });
    expectStatus(res, 200);
    staff.use(res.body);
    assert.equal(res.body.mfa, "done");
    assert.notEqual(staff.cookie, before.cookie);
    expectStatus(await staff.get("/members"), 200);
    expectProblem(await before.get("/members"), 401, "unauthenticated");
    expectProblem(await staff.post("/auth/mfa/verify", { code: "123456" }), 409, "mfa_already_done");
  });

  it("M2: accepts each code once, also when it is used at the same moment", async () => {
    const g = await newGym();
    const browsers = await Promise.all([1, 2, 3].map(() => signIn(g.user.email)));
    const code = await g.app.code();
    const answers = await together(3, (i) => browsers[i]!.post("/auth/mfa/verify", { code }));
    assert.deepEqual(statuses(answers), { 200: 1, 401: 2 });
    for (const a of answers) if (a.status === 401) expectProblem(a, 401, "invalid_code");
  });

  it("M2: accepts each recovery code once", async () => {
    const g = await newGym();
    const verify = async (json: object) => (await signIn(g.user.email)).post("/auth/mfa/verify", json);
    expectStatus(await verify({ recovery_code: g.recoveryCodes[0] }), 200);
    expectProblem(await verify({ recovery_code: g.recoveryCodes[0] }), 401, "invalid_code");
    expectStatus(await verify({ recovery_code: g.recoveryCodes[1] }), 200);
    expectProblem(await verify({}), 422);
    expectProblem(await verify({ code: "123456", recovery_code: g.recoveryCodes[2] }), 422);
  });

  it("M2: stops guessing after five wrong codes, in all sessions together", async () => {
    const g = await newGym();
    const browsers = await Promise.all([1, 2, 3, 4].map(() => signIn(g.user.email)));
    const right = await g.app.code();
    const answers = await together(20, (i) => browsers[i % 4]!.post("/auth/mfa/verify", { code: g.app.wrong(i) }));
    const counts = statuses(answers);
    assert.ok((counts[401] ?? 0) <= 5, `${counts[401]} codes were checked, only 5 are allowed. Counting and checking must be one step`);
    assert.equal((counts[401] ?? 0) + (counts[429] ?? 0), 20, JSON.stringify(counts));
    expectProblem(await browsers[0]!.post("/auth/mfa/verify", { code: right }), 429, "mfa_locked");
    await sleep(LOCK_MS + 1000);
    expectStatus(await browsers[0]!.post("/auth/mfa/verify", { code: right }), 200);
  });

  it("M2: is not needed for members", async () => {
    const { gym } = await bareGym();
    const browser = await signIn((await newAccount(gym.id)).email);
    expectProblem(await browser.post("/auth/mfa/verify", { code: "123456" }), 409, "mfa_not_needed");
  });
});

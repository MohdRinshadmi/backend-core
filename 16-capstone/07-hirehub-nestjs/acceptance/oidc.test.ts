/** Milestone M2: tokens come from Keycloak, and only the right ones count. Needs your Keycloak, see README.md. */
import assert from "node:assert/strict";
import { createPublicKey } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, decodeJwt, expectProblem, expectStatus, forgeHs256Jwt, request, requireService, sleep, tamperJwt, uniq, uniqEmail, unsignedJwt, waitFor, type ApiResponse } from "../../tools/acceptance-kit.ts";
import {
  adminToken, AUDIENCE, backOffice, expectFields, keycloak, KEYCLOAK_URL, ME_FIELDS, newKeycloakUser, newPerson, Person, prepareKeycloak, REALM, userTokens, type Me,
} from "./helpers.ts";

before(async () => { await requireService(); await prepareKeycloak(); });
const me = (token: string) => api.get<Me>("/me", { token });
const jwks = async () => (await request("GET", `${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/certs`)).body.keys as (JsonWebKey & { kid: string; use: string })[];

describe("accounts", () => {
  it("M2: appear with the first request, once, also in a race", async () => {
    const email = uniqEmail("new");
    await newKeycloakUser(email, true, "Nora New");
    const token = (await userTokens(email)).access_token;
    const answers = await Promise.all(Array.from({ length: 10 }, () => me(token)));
    for (const a of answers) expectStatus(a, 200);
    assert.equal(new Set(answers.map((a) => a.body.id)).size, 1, "one person got several accounts");
    const body = answers[0]!.body;
    expectFields(body, ME_FIELDS);
    assert.deepEqual([body.display_name, body.email, body.email_verified, body.memberships], ["Nora New", email, true, []]);
  });

  it("M2: belong to the subject, and not to the email address", async () => {
    const p = await newPerson();
    const newEmail = uniqEmail("renamed");
    await keycloak("PUT", `/users/${p.subject}`, { email: newEmail, emailVerified: true, firstName: "Pat", lastName: "Person" }, 204);
    const after = await me((await userTokens(newEmail).catch(() => userTokens(p.email))).access_token);
    expectStatus(after, 200);
    assert.deepEqual([after.body.id, after.body.email], [p.id, newEmail], "the same person must keep the account, with the new address");

    // Somebody leaves, and later a new colleague gets the same address.
    const old = await newPerson();
    await keycloak("DELETE", `/users/${old.subject}`, undefined, 204);
    const successor = new Person(old.email, await newKeycloakUser(old.email));
    assert.notEqual((await successor.me()).id, old.id, "a new person took over the account of somebody else");
  });
});

describe("tokens", () => {
  it("M2: are refused if anything about them is wrong, without saying what", async () => {
    const p = await newPerson();
    const good = await userTokens(p.email);
    expectStatus(await me(good.access_token), 200);
    const { payload, header } = decodeJwt(good.access_token);
    assert.ok([payload.aud].flat().includes(AUDIENCE), "the test client gives the wrong audience");
    const key = (await jwks()).find((k) => k.kid === header.kid)!;
    const pem = createPublicKey({ key: { ...key }, format: "jwk" }).export({ type: "spki", format: "pem" }).toString();

    const bad: Record<string, string> = {
      "no JWT": "hello",
      "changed payload": tamperJwt(good.access_token, { sub: uniq("somebody") }),
      "alg none": unsignedJwt(good.access_token),
      "HS256 with the public key as the secret": forgeHs256Jwt(payload, pem, { kid: header.kid }),
      "another audience": (await userTokens(p.email, "hirehub-tests-other-audience")).access_token,
      "another issuer": await adminToken(),
      "an ID token, although its audience is right": good.id_token!,
    };
    assert.ok([decodeJwt(good.id_token!).payload.aud].flat().includes(AUDIENCE));
    const texts = new Set<string>();
    const check = (what: string, res: ApiResponse) => {
      assert.equal(res.status, 401, what);
      const problem = expectProblem(res, 401, "unauthenticated");
      assert.match(res.headers.get("www-authenticate") ?? "", /^Bearer\b/i, what);
      texts.add(`${problem.title} ${problem.detail}`);
    };
    for (const [what, token] of Object.entries(bad)) check(what, await me(token));
    assert.equal(texts.size, 1, `the answers tell an attacker what to repair: ${[...texts].join(" | ")}`);
    check("no token", await api.get("/me"));
    check("Basic", await api.get("/me", { headers: { authorization: "Basic YTpi" } }));
  });

  it("M2: end when they say so", { timeout: 60_000 }, async () => {
    const p = await newPerson();
    const { access_token } = await userTokens(p.email, "hirehub-tests-short");
    const { payload } = decodeJwt(access_token);
    assert.ok(payload.exp - payload.iat <= 5, "the test client should give tokens for one second");
    await sleep(payload.exp * 1000 - Date.now() + 7000); // 5 s of tolerance are allowed
    expectProblem(await me(access_token), 401, "unauthenticated");
  });

  it("M2: work after Keycloak has changed its key, without a restart", { timeout: 420_000 }, async (ctx) => {
    if (process.env.KEY_ROTATION_TEST !== "true") return ctx.skip("KEY_ROTATION_TEST is not true. Run this test alone, because it affects every new token");
    const p = await newPerson();
    const before = (await userTokens(p.email)).access_token;
    expectStatus(await me(before), 200);
    // Old test keys go away after an hour. No token lives that long.
    const { body: components } = await keycloak<{ id: string; name: string }[]>("GET", "/components?type=org.keycloak.keys.KeyProvider");
    const mine = components.filter((c) => c.name.startsWith("acceptance-"));
    for (const c of mine) if (Number(c.name.split("-")[1]) < Date.now() - 3_600_000) await keycloak("DELETE", `/components/${c.id}`, undefined, 204, 404);
    const realmId = (await keycloak("GET", "")).body.id;
    await keycloak("POST", "/components", {
      name: `acceptance-${Date.now()}`, parentId: realmId, providerId: "rsa-generated", providerType: "org.keycloak.keys.KeyProvider",
      config: { priority: [String(Math.floor(Date.now() / 1000))], enabled: ["true"], active: ["true"], algorithm: ["RS256"], keySize: ["2048"] },
    }, 201);
    const after = await waitFor(async () => { const t = (await userTokens(p.email)).access_token; return decodeJwt(t).header.kid !== decodeJwt(before).header.kid && t; }, { what: "Keycloak to use the new key" });
    // Tokens live for 5 minutes, so get a fresh one while waiting.
    await waitFor(async () => (await me((await userTokens(p.email)).access_token)).status === 200, { timeoutMs: 300_000, intervalMs: 2000, what: "the service to accept the new key" });
    expectStatus(await me(after), 200);
    expectStatus(await me(before), 200); // the old key is still published, so older tokens stay valid
  });

  it("M2: with invented key names do not stop the others", async () => {
    const p = await newPerson();
    const good = (await userTokens(p.email)).access_token;
    const [, body, signature] = good.split(".");
    const invented = () => `${Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid: uniq("kid") })).toString("base64url")}.${body}.${signature}`;
    const answers = await Promise.all(Array.from({ length: 100 }, (_, i) => me(i % 10 === 0 ? good : invented())));
    answers.forEach((a, i) => assert.equal(a.status, i % 10 === 0 ? 200 : 401));
  });
});

describe("scopes", () => {
  it("M2: separate people from programs", async () => {
    const p = await newPerson();
    const res = await p.post("/companies", { name: "Mine", admin_user_id: p.id });
    expectProblem(res, 403, "insufficient_scope");
    expectProblem(await backOffice.get("/me"), 403, "insufficient_scope");
    const made = await backOffice.post("/companies", { name: "Real", admin_user_id: p.id });
    expectStatus(made, 201);
    expectFields(made.body, "id name created_at");
    assert.deepEqual((await p.me()).memberships, [{ company: { id: made.body.id, name: "Real" }, role: "company_admin", departments: [] }]);
    const unknown = await backOffice.post("/companies", { name: "Nobody", admin_user_id: "no-such-user" });
    assert.ok(expectProblem(unknown, 422).errors?.some((e) => e.path === "admin_user_id"));
  });
});

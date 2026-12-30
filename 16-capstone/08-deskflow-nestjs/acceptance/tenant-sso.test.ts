/** Milestone M3: every tenant brings its own login. These tests create realms in your Keycloak, and delete them again. */
import assert from "node:assert/strict";
import { createPublicKey } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { api, decodeJwt, expectProblem, expectStatus, forgeHs256Jwt, request, requireService, sleep, tamperJwt, uniq, unsignedJwt, waitFor } from "../../tools/acceptance-kit.ts";
import { backOffice, ensureRealm, issuerOf, keycloak, newClient, newLogin, newTenant, ok, Person, SHARED_REALM, tenantInput, userTokens, type Agent, type Tenant } from "./helpers.ts";

const created: string[] = [];
const ownRealm = async () => { const realm = uniq("deskflow-idp"); created.push(realm); await ensureRealm(realm); return realm; };
const me = (t: Tenant, token: string) => api.get<Agent>(`/t/${t.slug}/me`, { token });

before(() => requireService());
after(async () => { for (const realm of created) await keycloak("DELETE", `/${realm}`, undefined, 204, 404); });

describe("each tenant has its own identity provider", () => {
  it("M3: a login counts only for the tenant that it belongs to", async () => {
    const [a, b] = await Promise.all([newTenant({ realm: await ownRealm() }), newTenant({ realm: await ownRealm() })]);
    assert.equal((await a.admin.me()).role, "admin");
    assert.equal((await b.admin.me()).role, "admin");
    expectProblem(await me(b, await a.admin.token()), 401, "unauthenticated");
    expectProblem(await me(a, await b.admin.token()), 401, "unauthenticated");
  });

  it("M3: two tenants can share an issuer, and the audience tells them apart", async () => {
    const [a, b] = await Promise.all([newTenant(), newTenant()]);
    // One person works for both companies, and gets one account in each.
    const inA = await newLogin(a, "Bo Both");
    const inB = new Person(b.slug, b.realm, b.slug, inA.email, inA.subject);
    const [x, y] = [await inA.me(), await inB.me()];
    assert.notEqual(x.id, y.id);
    expectProblem(await me(b, await inA.token()), 401, "unauthenticated");
    ok(await a.admin.patch(`/agents/${x.id}`, { role: "admin" }));
    assert.equal((await inB.me()).role, "viewer", "a role in one tenant changed the other one");
  });

  it("M3: the same subject from another issuer is somebody else", async () => {
    // An attacker with their own identity provider can choose every subject. The issuer has to count, too.
    const victim = await newTenant();
    const foreign = decodeJwt((await userTokens(SHARED_REALM, victim.slug, victim.admin.email)).access_token).payload;
    const attacker = ok(await backOffice.post("/tenants", tenantInput({ connection: { issuer: "https://attacker.example.test", audience: victim.slug, just_in_time: true }, first_admin: { subject: victim.admin.subject, email: "x@example.test", display_name: "X" } })), 201);
    expectProblem(await api.get(`/t/${attacker.slug}/me`, { token: await victim.admin.token() }), 401, "unauthenticated");
    assert.equal(foreign.sub, victim.admin.subject);
    assert.equal((await victim.admin.me()).id, victim.admin.id);
  });
});

describe("accounts", () => {
  it("M3: appear with the first request if the tenant wants this, once, also in a race", async () => {
    const p = await newLogin(await newTenant(), "Nora New");
    const token = await p.token();
    const answers = await Promise.all(Array.from({ length: 10 }, () => api.get<Agent>(`/t/${p.slug}/me`, { token })));
    assert.equal(new Set(answers.map((r) => ok(r).id)).size, 1, "one person got several accounts");
    assert.deepEqual([answers[0]!.body.display_name, answers[0]!.body.email, answers[0]!.body.role, answers[0]!.body.active], ["Nora New", p.email, "viewer", true]);
  });

  it("M3: do not appear if the directory of the company decides", async () => {
    const t = await newTenant({ justInTime: false });
    const p = await newLogin(t);
    expectProblem(await p.get("/me"), 403, "not_provisioned");
    assert.equal((await t.admin.all("/agents")).length, 1);
  });
});

describe("tokens", () => {
  it("M3: are refused if anything about them is wrong, without saying what", async () => {
    const t = await newTenant();
    const good = await userTokens(SHARED_REALM, t.slug, t.admin.email);
    expectStatus(await me(t, good.access_token), 200);
    const { payload, header } = decodeJwt(good.access_token);
    const keys = (await request("GET", `${issuerOf(SHARED_REALM)}/protocol/openid-connect/certs`)).body.keys as (JsonWebKey & { kid: string })[];
    const pem = createPublicKey({ key: { ...keys.find((k) => k.kid === header.kid)! }, format: "jwk" }).export({ type: "spki", format: "pem" }).toString();
    assert.ok([decodeJwt(good.id_token!).payload.aud].flat().includes(t.slug), "the ID token of the test has the wrong audience");
    const bad: Record<string, string> = {
      "changed payload": tamperJwt(good.access_token, { sub: uniq("somebody") }),
      "alg none": unsignedJwt(good.access_token),
      "HS256 with the public key as the secret": forgeHs256Jwt(payload, pem, { kid: header.kid }),
      "an ID token, although its audience is right": good.id_token!,
      "an issuer that differs by one slash": tamperJwt(good.access_token, { iss: `${payload.iss}/` }),
    };
    const texts = new Set<string>();
    for (const [what, token] of Object.entries(bad)) {
      const res = await me(t, token);
      assert.equal(res.status, 401, what);
      const p = expectProblem(res, 401, "unauthenticated");
      texts.add(`${p.title} ${p.detail}`);
    }
    assert.equal(texts.size, 1, `the answers tell an attacker what to repair: ${[...texts].join(" | ")}`);
  });

  it("M3: end when they say so", async () => {
    const t = await newTenant();
    const clientId = `${t.slug}-short`;
    await newClient(SHARED_REALM, clientId, t.slug, { "access.token.lifespan": "2" });
    const { access_token } = await userTokens(SHARED_REALM, clientId, t.admin.email);
    expectStatus(await me(t, access_token), 200);
    await sleep(8500); // 2 s, and at most 5 s of tolerance
    expectProblem(await me(t, access_token), 401, "unauthenticated");
  });
});

describe("keys", () => {
  it("M3: a new key of one tenant works without a restart", { timeout: 120_000 }, async () => {
    const realm = await ownRealm();
    const t = await newTenant({ realm });
    const before = (await userTokens(realm, t.slug, t.admin.email)).access_token;
    expectStatus(await me(t, before), 200);
    await keycloak("POST", `/${realm}/components`, {
      name: uniq("rsa"), providerId: "rsa-generated", providerType: "org.keycloak.keys.KeyProvider", config: { priority: ["1000"], enabled: ["true"], active: ["true"], algorithm: ["RS256"], keySize: ["2048"] },
    }, 201);
    const later = (await userTokens(realm, t.slug, t.admin.email)).access_token;
    assert.notEqual(decodeJwt(later).header.kid, decodeJwt(before).header.kid, "Keycloak still signs with the old key");
    await waitFor(async () => (await me(t, later)).status === 200, { timeoutMs: 60_000, intervalMs: 1000, what: "a token with the new key" });
    expectStatus(await me(t, before), 200);
  });

  it("M3: an identity provider that is down hurts only its own tenant", async () => {
    const good = await newTenant();
    const broken = ok(await backOffice.post("/tenants", tenantInput({ connection: { issuer: "https://idp.invalid/realms/x", audience: "x", just_in_time: true } })), 201);
    const token = tamperJwt(await good.admin.token(), { iss: "https://idp.invalid/realms/x", aud: "x" });
    const started = Date.now();
    const waiting = Array.from({ length: 30 }, () => api.get(`/t/${broken.slug}/me`, { token, timeoutMs: 20_000 }));
    for (let i = 0; i < 10; i++) {
      const t0 = Date.now();
      expectStatus(await good.admin.get("/me"), 200);
      assert.ok(Date.now() - t0 < 2000, "a healthy tenant waits for the broken one");
    }
    for (const res of await Promise.all(waiting)) {
      expectProblem(res, 503, "identity_provider_unavailable");
      assert.match(res.headers.get("retry-after") ?? "", /^[1-9]\d*$/);
    }
    assert.ok(Date.now() - started < 15_000, "loading the keys needs a timeout");
    expectStatus(await api.get("/readyz"), 200);
  });
});

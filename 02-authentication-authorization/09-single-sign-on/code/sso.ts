/**
 * Single sign-on with one identity provider and two applications.
 * HTTP redirects are modelled as function calls so the logic stays visible.
 * Run: npx tsx 02-authentication-authorization/09-single-sign-on/code/sso.ts
 */
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign, verify, type KeyObject } from "node:crypto";

type Proof = { issuer: string; audience: string; subject: string; email: string; requestId: string; exp: number };
type Signed = { payload: string; signature: Buffer };
/** Cookies are separated by site, as in a real browser. */
type Browser = { cookies: Record<string, string>; passwordsTyped: number };

class IdP {
  private keys = generateKeyPairSync("ed25519");
  private sessions = new Map<string, string>(); // cookie → email
  private active = new Set<string>();
  constructor(readonly issuer: string, emails: string[]) { emails.forEach((e) => this.active.add(e)); }
  get publicKey(): KeyObject { return this.keys.publicKey; }

  /** The user arrives by redirect from an application. */
  authorize(b: Browser, email: string, audience: string, requestId: string): Signed {
    let who = this.sessions.get(b.cookies[this.issuer]);
    if (!who) { // no IdP session yet: show the login page
      b.passwordsTyped++;
      if (!this.active.has(email)) throw new Error("login failed");
      who = email;
      this.sessions.set((b.cookies[this.issuer] = randomUUID()), who);
    }
    const proof: Proof = { issuer: this.issuer, audience, subject: `id-${who}`, email: who, requestId, exp: Date.now() + 60_000 };
    const payload = JSON.stringify(proof);
    return { payload, signature: sign(null, Buffer.from(payload), this.keys.privateKey) };
  }
  disable(email: string) {
    this.active.delete(email);
    for (const [k, v] of this.sessions) if (v === email) this.sessions.delete(k);
  }
}

type Connection = { idp: IdP; domains: string[] }; // one per customer company
class App {
  private sessions = new Map<string, { tenant: string; email: string }>();
  private pending = new Map<string, string>(); // requestId → tenant
  constructor(readonly name: string, private connections: Record<string, Connection>) {}

  start(tenant: string): string {
    const id = randomUUID();
    this.pending.set(id, tenant);
    return id;
  }
  callback(b: Browser, s: Signed) {
    const p = JSON.parse(s.payload) as Proof;
    const tenant = this.pending.get(p.requestId);
    this.pending.delete(p.requestId); // an answer can be used once
    if (!tenant) throw new Error("not an answer to our request");
    const c = this.connections[tenant]; // the key is chosen by OUR record, not by the message
    if (!verify(null, Buffer.from(s.payload), c.idp.publicKey, s.signature)) throw new Error("bad signature");
    if (p.audience !== this.name) throw new Error("meant for another app");
    if (p.exp < Date.now()) throw new Error("expired");
    if (!c.domains.includes(p.email.split("@")[1])) throw new Error("domain not owned by this tenant");
    this.sessions.set((b.cookies[this.name] = randomUUID()), { tenant, email: p.email });
  }
  login(b: Browser, tenant: string, email: string) {
    const id = this.start(tenant);
    this.callback(b, this.connections[tenant].idp.authorize(b, email, this.name, id));
  }
  whoami(b: Browser) { return this.sessions.get(b.cookies[this.name])?.email ?? null; }
  /** What a SCIM "active: false" call should trigger. */
  deprovision(email: string) { for (const [k, v] of this.sessions) if (v.email === email) this.sessions.delete(k); }
}

const acmeIdp = new IdP("idp.acme.com", ["ada@acme.com"]);
const evilIdp = new IdP("idp.evil.com", ["ceo@acme.com"]); // Evil controls its own IdP and claims any email it likes
const connections = { acme: { idp: acmeIdp, domains: ["acme.com"] }, evil: { idp: evilIdp, domains: ["evil.com"] } };
const wiki = new App("wiki", connections), payroll = new App("payroll", connections);

const ada: Browser = { cookies: {}, passwordsTyped: 0 };
wiki.login(ada, "acme", "ada@acme.com");
payroll.login(ada, "acme", "ada@acme.com");
assert.deepEqual([wiki.whoami(ada), payroll.whoami(ada), ada.passwordsTyped], ["ada@acme.com", "ada@acme.com", 1]);
console.log("two applications, one password prompt");

// A proof issued for the wiki is no use at payroll
const id = payroll.start("acme");
assert.throws(() => payroll.callback(ada, acmeIdp.authorize(ada, "ada@acme.com", "wiki", id)), /another app/);

// Another tenant's IdP cannot speak for acme.com
assert.throws(() => wiki.login({ cookies: {}, passwordsTyped: 0 }, "evil", "ceo@acme.com"), /domain not owned/);
const mallory: Browser = { cookies: {}, passwordsTyped: 0 };
const acmeRequest = wiki.start("acme");
assert.throws(() => wiki.callback(mallory, evilIdp.authorize(mallory, "ceo@acme.com", "wiki", acmeRequest)), /bad signature/);
console.log("refused: wrong audience, unowned domain, wrong signer");

// Offboarding
acmeIdp.disable("ada@acme.com");
assert.equal(wiki.whoami(ada), "ada@acme.com");
console.log("disabled at the IdP, but the wiki session still works ← the gap SCIM must close");
wiki.deprovision("ada@acme.com");
assert.equal(wiki.whoami(ada), null);
assert.throws(() => wiki.login(ada, "acme", "ada@acme.com"), /login failed/);

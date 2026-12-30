/** Milestone M6: every wire is encrypted, every service shows its passport, and no password lives for long. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { join } from "node:path";
import { before, describe, it, type TestContext } from "node:test";
import tls from "node:tls";
import { config, env, requireService } from "../../tools/acceptance-kit.ts";
import { books, check, command, newPerson, richPerson, runCommand, sleep, steadyLoad, tally } from "./helpers.ts";

before(() => requireService());
const { hostname, port } = new URL(config.baseUrl);
const handshake = (options: tls.ConnectionOptions) => new Promise<string>((resolve) => {
  const s = tls.connect({ host: hostname, port: Number(port || 443), servername: hostname, ...options }, () => { resolve(s.getProtocol() ?? "none"); s.end(); });
  s.on("error", (e: NodeJS.ErrnoException) => resolve(`refused: ${e.code ?? e.message}`));
});

describe("the outside", () => {
  it("speaks only TLS 1.2 and newer, with a certificate that fits", async () => {
    assert.ok(config.baseUrl.startsWith("https://"), "BASE_URL must begin with https://");
    assert.equal(await handshake({}), "TLSv1.3");
    assert.equal(await handshake({ maxVersion: "TLSv1.2" }), "TLSv1.2");
    // SECLEVEL=0, or our own side would refuse the old version before the server can.
    assert.match(await handshake({ minVersion: "TLSv1", maxVersion: "TLSv1.1", ciphers: "DEFAULT@SECLEVEL=0" }), /^refused/);
  });

  it("sends everybody from HTTP to HTTPS", async () => {
    const url = new URL(env("HTTP_URL", "http://localhost:8080"));
    const res = await new Promise<http.IncomingMessage>((resolve, reject) => { http.request(new URL("/me?x=1", url), { method: "POST" }, resolve).on("error", reject).end(); });
    res.resume();
    assert.equal(res.statusCode, 308, "308 keeps the method. 301 may turn a POST into a GET");
    const to = new URL(res.headers.location ?? "");
    assert.deepEqual([to.protocol, to.pathname + to.search], ["https:", "/me?x=1"]);
  });
});

describe("the ledger", () => {
  /** Calls the ledger directly, with the passport of one service. */
  async function callLedger(t: TestContext, who: string | null, method: string, path: string): Promise<string | undefined> {
    const [url, dir] = [command("LEDGER_URL"), command("CERT_DIR")];
    if (!url || !dir) { t.skip("LEDGER_URL and CERT_DIR are not set"); return undefined; }
    const read = (name: string) => { const file = join(dir, name); assert.ok(existsSync(file), `${file} is missing. See the README`); return readFileSync(file); };
    const passport = who === null ? {} : { cert: read(`${who}.pem`), key: read(`${who}-key.pem`) };
    return new Promise((resolve) => {
      const req = https.request(new URL(path, url), { method, ca: read("ca.pem"), servername: "ledger", agent: false, timeout: 5_000, ...passport }, (res) => { res.resume(); res.on("end", () => resolve(String(res.statusCode))); res.on("error", () => resolve("refused")); });
      req.on("error", () => resolve("refused")).on("timeout", () => req.destroy(new Error("timeout")));
      req.end();
    });
  }
  it("talks only to services with a passport from our own office", async (t) => {
    const friend = await callLedger(t, "api", "GET", "/readyz");
    if (friend === undefined) return;
    assert.equal(friend, "200", "first of all, the right passport must work. Otherwise a no proves nothing");
    assert.equal(await callLedger(t, null, "GET", "/readyz"), "refused");
    assert.equal(await callLedger(t, "stranger", "GET", "/readyz"), "refused");
  });

  it("knows who may do what", async (t) => {
    const projector = await callLedger(t, "projector", "GET", "/events?after=0&limit=1");
    if (projector === undefined) return;
    assert.equal(projector, "200");
    assert.equal(await callLedger(t, "projector", "POST", "/commands"), "403", "who only reads may never write");
    assert.equal(await callLedger(t, "api", "GET", "/events?after=0&limit=1"), "403", "the API has no need to read all events");
  });

  it("cannot be reached by a pod that is not on the list", async (t) => {
    const intruder = command("INTRUDER_CMD");
    if (!intruder) return t.skip("INTRUDER_CMD is not set");
    await assert.rejects(runCommand(intruder, 60_000), "a pod without permission has reached the ledger. Does your cluster enforce network policies?");
  });
});

describe("things that end", () => {
  /** Money goes back and forth while something changes below. */
  async function payDuring(t: TestContext, name: string, allowed: number): Promise<void> {
    const cmd = command(name);
    if (!cmd) return t.skip(`${name} is not set`);
    const [ann, bob] = [await richPerson(100_000), await newPerson()];
    const load = steadyLoad(20, () => ann.pay(bob, 1));
    await sleep(1_000);
    await runCommand(cmd);
    await sleep(15_000);
    const results = await load.stop();
    t.diagnostic(JSON.stringify(tally(results)));
    const failed = results.filter((r) => r.status !== "201").length;
    assert.ok(failed <= results.length * allowed, `${failed} of ${results.length} payments failed`);
    assert.deepEqual(tally(results.slice(-60)), { "201": 60 }, "after some seconds, everything must be normal again");
    // A payment without an answer may have happened. Never more than that.
    const c = await check(ann);
    const paid = 100_000 - c.from_events;
    assert.ok(paid >= results.length - failed && paid <= results.length, `${paid} payments are in the books, and ${results.length - failed} were confirmed`);
    await books();
  }
  it("such as a password of the database: a new one comes, and people go on paying", (t) => payDuring(t, "DB_CREDENTIALS_REVOKE_CMD", 0.1));
  it("such as a certificate: the new one is used without a restart", (t) => payDuring(t, "CERT_ROTATE_CMD", 0));
});

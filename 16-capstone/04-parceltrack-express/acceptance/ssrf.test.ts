/** Milestone M7: the merchant chooses where your worker connects to. It must never be your own network. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, env, expectInvalid, expectProblem, expectStatus, requireService, startMockServer, uniq, type MockServer } from "../../tools/acceptance-kit.ts";
import { ALL_ATTEMPTS_MS, deliveryBecomes, newEndpoint, newMerchant, newShipment, startReceiver, tryEndpoint, type Receiver } from "./helpers.ts";

let shop: Receiver; // an allowed address
let internal: MockServer; // stands for a database or an admin page
before(async () => {
  await requireService();
  shop = await startReceiver(Number(env("SSRF_RECEIVER_PORT", "18102")));
  internal = await startMockServer();
});
after(async () => { await shop?.close(); await internal?.close(); });

describe("webhook addresses", () => {
  it("inside a private network are refused in every spelling, with the same answer", async () => {
    const m = await newMerchant();
    const answers = new Set<string>();
    for (const url of [
      "https://127.0.0.1/", "https://localhost/", "https://LOCALHOST./", "https://[::1]/", "https://0.0.0.0/", "https://127.1/", "https://2130706433/", "https://0x7f000001/", "https://0177.0.0.1/",
      "https://[::ffff:127.0.0.1]/", "https://[::ffff:7f00:1]/", "https://169.254.169.254/latest/meta-data/", "https://10.0.0.1/", "https://172.16.0.1/", "https://192.168.1.1/", "https://100.64.0.1/",
      "https://[fd00::1]/", "https://[fe80::1]/", "https://[64:ff9b::7f00:1]/", "https://224.0.0.1/", "https://255.255.255.255/",
    ]) {
      const res = await tryEndpoint(m, url);
      const p = expectProblem(res, 422, "url_not_allowed");
      assert.ok(res.ms < 4000, `${url} took ${res.ms.toFixed(0)} ms. Did the service try to connect?`);
      answers.add(`${p.title} ${p.detail ?? ""}`);
    }
    assert.equal(answers.size, 1, `different answers help an attacker to scan your network: ${[...answers].join(" | ")}`);
  });

  it("need https, the usual port and no password", async () => {
    const m = await newMerchant();
    for (const url of ["http://93.184.215.14/", "https://93.184.215.14:6379/", "https://user:password@93.184.215.14/", "ftp://93.184.215.14/", "file:///etc/passwd", "javascript:alert(1)"]) {
      expectProblem(await tryEndpoint(m, url), 422, "url_not_allowed");
    }
    expectInvalid(await api.post("/v2/webhook-endpoints", { apiKey: m.key, json: { url: 5, event_types: [] } }), "url", "event_types");
  });

  it("next to an allowed one stay forbidden", async () => {
    const m = await newMerchant();
    expectProblem(await tryEndpoint(m, `${internal.url}/admin`), 422, "url_not_allowed");
    assert.equal(internal.requests.length, 0, "the service connected to an internal address");
  });
});

describe("a delivery", () => {
  it("never follows a redirect", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox((n) => (n === 1 ? { status: 307, headers: { location: `${internal.url}/admin` } } : { status: 200 }));
    await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const [first] = await inbox.waitFor(2, ALL_ATTEMPTS_MS);
    const d = await deliveryBecomes(m, String(first!.headers["webhook-id"]), "delivered");
    assert.deepEqual(d.attempts.map((a) => a.response_status), [307, 200], "a redirect is a failed attempt");
    assert.equal(internal.requests.length, 0, "the service followed a redirect to an internal address");
  });

  it("does not show what the server answered", async () => {
    const m = await newMerchant();
    const secret = uniq("internal-secret");
    const inbox = shop.inbox(() => ({ status: 200, body: secret, headers: { "x-internal": secret } }));
    await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const [first] = await inbox.waitFor(1);
    const id = String(first!.headers["webhook-id"]);
    await deliveryBecomes(m, id, "delivered");
    const res = await api.get(`/v2/webhook-deliveries/${id}`, { apiKey: m.key });
    expectStatus(res, 200);
    assert.ok(!res.text.includes(secret), "an attacker could read internal pages through the delivery log");
  });

  it("does not wait for an endless answer", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox((n) => (n === 1 ? { status: 200, body: Buffer.alloc(20_000_000, "x") } : { status: 200 }));
    await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const [first] = await inbox.waitFor(1);
    const d = await deliveryBecomes(m, String(first!.headers["webhook-id"]), "delivered");
    assert.equal(d.attempts.length, 1, "the status is enough. Throw the body away.");
  });
});

/** Milestone M5: a token bucket for each key, shared by all replicas. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { burst, expectProblem, expectStatus, requireService, sleep, statusCounts, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { newKey, newMerchant, operatorKey, secondReplica, tryNewKey, whoAmI } from "./helpers.ts";

before(() => requireService());
const answers = (results: PromiseSettledResult<ApiResponse>[]) => results.map((r) => { assert.equal(r.status, "fulfilled"); return (r as PromiseFulfilledResult<ApiResponse>).value; });

/** Sends n requests together. The bucket may give back some tokens while they run, so the upper limit depends on the time. */
async function drain(key: string, n: number, limit: { per_second: number; burst: number }, urls = [""]): Promise<ApiResponse[]> {
  const start = performance.now();
  const results = await burst(n, (i) => whoAmI(key, urls[i % urls.length]));
  const refill = Math.ceil(((performance.now() - start) / 1000) * limit.per_second) + 1;
  const ok = statusCounts(results)["200"] ?? 0;
  assert.ok(ok >= limit.burst && ok <= limit.burst + refill, `${ok} of ${n} requests passed, expected ${limit.burst} to ${limit.burst + refill}`);
  return answers(results);
}

describe("the bucket of a key", () => {
  it("allows a burst and then says when to come back", async () => {
    const limit = { per_second: 1, burst: 10 };
    const m = await newMerchant(limit);
    const refused = (await drain(m.key, 40, limit)).filter((r) => r.status !== 200);
    for (const r of refused) expectProblem(r, 429, "rate_limited");
    const wait = Number(refused[0]!.headers.get("retry-after"));
    assert.ok(wait >= 1 && wait <= 2, `Retry-After is ${wait}, but one token takes 1 s`);
    await sleep(wait * 1000 + 100);
    expectStatus(await whoAmI(m.key), 200);
  });

  it("fills up little by little, not all at once", async () => {
    const limit = { per_second: 5, burst: 20 };
    const m = await newMerchant(limit);
    await drain(m.key, 60, limit);
    await sleep(2000); // 10 tokens, not 20
    const ok = statusCounts(await burst(40, () => whoAmI(m.key)))["200"] ?? 0;
    assert.ok(ok >= 9 && ok <= 17, `${ok} requests passed after 2 s, expected about 10`);
  });

  it("is described in the headers of every answer", async () => {
    const m = await newMerchant({ per_second: 1, burst: 5 });
    const [first, second] = [await whoAmI(m.key), await whoAmI(m.key)];
    for (const r of [first, second]) assert.equal(r.headers.get("ratelimit-limit"), "5");
    const left = [first, second].map((r) => Number(r.headers.get("ratelimit-remaining")));
    assert.ok(left[0] === 4 && left[1]! <= 4 && left[1]! >= 3, `remaining: ${left}`);
    assert.match(second.headers.get("ratelimit-reset") ?? "", /^\d+$/);
    const refused = (await drain(m.key, 20, { per_second: 1, burst: 3 })).find((r) => r.status === 429)!;
    assert.equal(refused.headers.get("ratelimit-remaining"), "0");
  });

  it("does not affect other keys", async () => {
    const limit = { per_second: 1, burst: 5 };
    const [m, other] = [await newMerchant(limit), await newMerchant(limit)];
    const second = await newKey(m.key, ["shipments:read"]);
    await drain(second.key, 20, limit);
    expectStatus(await whoAmI(m.key), 200);
    expectStatus(await whoAmI(other.key), 200);
  });

  it("is checked before scopes and input", async () => {
    const limit = { per_second: 1, burst: 5 };
    const m = await newMerchant(limit);
    await drain(m.key, 20, limit);
    expectProblem(await tryNewKey(m.key, ["scans:write"], { nonsense: true }), 429, "rate_limited");
  });

  it("is shared by all replicas", async (t) => {
    if (!secondReplica) return t.skip("BASE_URL_2 is not set");
    const limit = { per_second: 1, burst: 20 };
    const m = await newMerchant(limit);
    await drain(m.key, 80, limit, ["", secondReplica]);
  });

  it("does not exist for the operator", async () => {
    const res = await whoAmI(operatorKey());
    expectStatus(res, 200);
    assert.equal(res.body.rate_limit, null);
    assert.equal(res.headers.get("ratelimit-limit"), null);
  });
});

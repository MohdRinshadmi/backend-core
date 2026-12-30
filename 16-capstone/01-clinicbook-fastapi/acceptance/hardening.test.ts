/** Milestone M9: metrics, CORS, headers and a short load check. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, env, expectBaselineHeaders, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics } from "../../tools/acceptance-kit.ts";
import { book, dateIn, newPatient, newPractice, slots, tryBook } from "./helpers.ts";

before(() => requireService());

describe("metrics", () => {
  it("count requests per route, not per URL", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const [slot] = await slots(doctor.user.id, dateIn(7));
    const first = await scrapeMetrics();
    const count = (name: string, s = first) => s.filter((x) => x.name === name).reduce((n, x) => n + x.value, 0);
    const a = await book(patient, doctor.user.id, slot!.starts_at);
    expectProblem(await tryBook(patient, doctor.user.id, slot!.starts_at), 409, "slot_taken");
    expectStatus(await api.get(`/appointments/${a.id}`, { token: patient.token }), 200);
    const second = await scrapeMetrics();
    for (const name of ["appointments_booked_total", "booking_conflicts_total", "http_requests_total", "http_request_duration_seconds_count"]) {
      assert.ok(metricSum(second, name) > count(name), `${name} did not grow`);
    }
    metricSum(second, "http_requests_total", { method: "POST", route: "/appointments", status: "2xx" });
    metricSum(second, "http_requests_total", { method: "POST", route: "/appointments", status: "4xx" });
    const leaked = second.find((s) => Object.values(s.labels).flatMap((v) => v.split("/")).some((v) => v === a.id || v === doctor.user.id));
    assert.equal(leaked, undefined, `an ID in a label creates one time series per appointment: ${JSON.stringify(leaked)}`);
  });

  it("put unknown paths into one route", async () => {
    await api.get("/scan-by-a-bot-1");
    const labels = (await scrapeMetrics()).flatMap((s) => Object.values(s.labels));
    assert.ok(!labels.some((v) => v.includes("scan-by-a-bot")));
  });
});

describe("browsers", () => {
  const origin = env("CORS_ORIGIN", "http://localhost:5173");
  const preflight = (from: string) => api.options("/auth/refresh", { headers: { origin: from, "access-control-request-method": "POST", "access-control-request-headers": "content-type" } });

  it("from the configured origin may send credentials", async () => {
    const res = await preflight(origin);
    expectStatus(res, 200, 204);
    assert.equal(res.headers.get("access-control-allow-origin"), origin);
    assert.equal(res.headers.get("access-control-allow-credentials"), "true");
    assert.match(res.headers.get("vary") ?? "", /origin/i);
    const real = await api.get("/healthz", { headers: { origin } });
    assert.equal(real.headers.get("access-control-allow-origin"), origin);
    assert.match(real.headers.get("vary") ?? "", /origin/i);
  });

  it("from other origins get no permission", async () => {
    for (const from of ["https://evil.example", `${origin}.evil.example`, "null"]) {
      for (const res of [await preflight(from), await api.get("/healthz", { headers: { origin: from } })]) {
        assert.equal(res.headers.get("access-control-allow-origin"), null, `${from} was allowed`);
      }
    }
  });

  it("get the baseline headers on every kind of answer", async () => {
    const patient = await newPatient();
    for (const res of [await api.get("/me", { token: patient.token }), await api.get("/me"), await api.post("/auth/login", { json: {} })]) expectBaselineHeaders(res);
  });
});

describe("load", () => {
  it("keeps bookings fast (smoke test, k6 measures the real target)", async (t) => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const free = await slots(doctor.user.id, dateIn(1), dateIn(20));
    const ms: number[] = [];
    for (let i = 0; i < 100; i += 5) {
      for (const r of await burst(5, (n) => tryBook(patient, doctor.user.id, free[i + n]!.starts_at))) {
        assert.equal(r.status, "fulfilled");
        expectStatus(r.value, 201);
        ms.push(r.value.ms);
      }
    }
    const p95 = ms.sort((a, b) => a - b)[94]!;
    t.diagnostic(`booking p95 = ${p95.toFixed(1)} ms`);
    assert.ok(p95 < 500, `p95 = ${p95.toFixed(0)} ms. The k6 target is 200 ms, this limit leaves room for other tests running now`);
  });
});

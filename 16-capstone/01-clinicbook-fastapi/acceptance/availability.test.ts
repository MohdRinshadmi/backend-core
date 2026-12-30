/** Milestone M7: lists that stay correct and fast with 100,000 appointments. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { appointmentsOf, book, dateIn, newPatient, newPractice, slots, type Appointment } from "./helpers.ts";

before(() => requireService());
const ids = (list: { id: string }[]) => list.map((a) => a.id);

/** One patient, two doctors with the same opening hours, so that start times are equal in pairs. */
async function manyAppointments() {
  const [one, two, patient] = await Promise.all([newPractice(), newPractice(), newPatient()]);
  const doctors = [one.doctor.user.id, two.doctor.user.id];
  const all: Appointment[] = [];
  for (const d of doctors) all.push(...await Promise.all((await slots(d, dateIn(7), dateIn(8))).map((s) => book(patient, d, s.starts_at))));
  return { patient, doctors, all };
}

describe("pages of appointments", () => {
  it("contain everything once, in both directions, although start times are equal", async () => {
    const { patient, all } = await manyAppointments(); // 24
    for (const sort of ["starts_at", "-starts_at"]) {
      const walked = await collectPages<Appointment>(`/appointments?limit=5&sort=${sort}`, { token: patient.token });
      assert.deepEqual(ids(walked).sort(), ids(all).sort());
      const times = walked.map((a) => a.starts_at);
      assert.deepEqual(times, [...times].sort((a, b) => (sort === "starts_at" ? 1 : -1) * a.localeCompare(b)));
    }
  });

  it("stay stable while new appointments arrive", async () => {
    const { patient, doctors, all } = await manyAppointments();
    const later = await slots(doctors[0]!, dateIn(9), dateIn(10));
    const earlier = await slots(doctors[0]!, dateIn(5), dateIn(6));
    const seen: string[] = [];
    let cursor: string | null = null;
    let page = 0;
    do {
      const res: ApiResponse = await api.get(`/appointments?limit=5${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { token: patient.token });
      expectStatus(res, 200);
      seen.push(...ids(res.body.data));
      cursor = res.body.next_cursor;
      if (page < 5) { await book(patient, doctors[0]!, earlier[page]!.starts_at); await book(patient, doctors[0]!, later[page]!.starts_at); }
      page++;
    } while (cursor && page < 50);
    assert.equal(new Set(seen).size, seen.length, "an appointment appeared twice");
    for (const id of ids(all)) assert.ok(seen.includes(id), "an appointment was skipped");
  });

  it("can be filtered", async () => {
    const { patient, doctors, all } = await manyAppointments();
    const [gone] = all;
    expectStatus(await api.post(`/appointments/${gone!.id}/cancel`, { token: patient.token }), 200);
    assert.deepEqual(ids(await appointmentsOf(patient, "&status=cancelled")), [gone!.id]);
    assert.equal((await appointmentsOf(patient, `&doctor_id=${doctors[1]}&status=booked`)).length, 12);
    const border = all[3]!.starts_at;
    const from = await appointmentsOf(patient, `&doctor_id=${doctors[0]}&starts_from=${border}`);
    const before = await appointmentsOf(patient, `&doctor_id=${doctors[0]}&starts_before=${border}`);
    assert.ok(ids(from).includes(all[3]!.id) && !ids(before).includes(all[3]!.id), "starts_from includes the border, starts_before does not");
    assert.equal(from.length + before.length, 12);
  });

  it("refuse limits, filters, orders and cursors that are not allowed", async () => {
    const { patient } = await manyAppointments();
    const get = (query: string) => api.get(`/appointments?${query}`, { token: patient.token });
    for (const limit of ["0", "101", "ten"]) expectInvalid(await get(`limit=${limit}`), "limit");
    expectInvalid(await get("status=lost"), "status");
    expectProblem(await get("patient_name=Ada"), 422, "unsupported_filter");
    expectProblem(await get("sort=reason"), 422, "unsupported_sort");
    const first = await get("limit=5&status=booked");
    const cursor = encodeURIComponent(first.body.next_cursor);
    expectStatus(await get(`limit=5&status=booked&cursor=${cursor}`), 200);
    expectProblem(await get("limit=5&cursor=made-up"), 422, "invalid_cursor");
    expectProblem(await get(`limit=5&status=booked&sort=-starts_at&cursor=${cursor}`), 422, "invalid_cursor");
    expectProblem(await get(`limit=5&cursor=${cursor}`), 422, "invalid_cursor"); // other filters than before
  });

  it("have a default size of 20", async () => {
    const { patient } = await manyAppointments();
    assert.equal((await api.get("/appointments", { token: patient.token })).body.data.length, 20);
  });
});

describe("speed with the seeded data", () => {
  it("answers slot searches quickly (smoke test, k6 measures the real target)", async (t) => {
    if (process.env.SEEDED !== "true") return t.skip("SEEDED=true is not set. Load the seed data first");
    const doctors = (await api.get("/doctors?limit=100")).body.data as { id: string }[];
    const ms: number[] = [];
    for (let i = 0; i < 110; i++) {
      const res = await api.get(`/doctors/${doctors[i % doctors.length]!.id}/slots?from=${dateIn(1)}&to=${dateIn(7)}`);
      expectStatus(res, 200);
      if (i >= 10) ms.push(res.ms); // the first ones warm up
    }
    const p95 = ms.sort((a, b) => a - b)[94]!;
    t.diagnostic(`slots p95 = ${p95.toFixed(1)} ms`);
    assert.ok(p95 < 150, `p95 = ${p95.toFixed(0)} ms. The k6 target is 50 ms, this limit leaves room for other tests running now`);
  });
});

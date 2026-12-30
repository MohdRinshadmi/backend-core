/** Milestone M5: one slot, one patient, whatever happens at the same time. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectInvalid, expectProblem, expectStatus, requireService, statusCounts } from "../../tools/acceptance-kit.ts";
import {
  APPOINTMENT_FIELDS, appointmentsOf, book, dateIn, DAY_MS, everyDay, expectFields, newPatient, newPractice, sameInstant, setSchedule, slots, tryBook,
  type Session,
} from "./helpers.ts";

before(() => requireService());
const move = (who: Session, id: string, starts_at: string) => api.post(`/appointments/${id}/reschedule`, { token: who.token, json: { starts_at } });
const cancel = (who: Session, id: string) => api.post(`/appointments/${id}/cancel`, { token: who.token });
const bookedWith = async (doctor: Session) => (await appointmentsOf(doctor, "&status=booked")).map((a) => a.starts_at);

describe("booking", () => {
  it("creates an appointment and takes the slot", async () => {
    const [{ clinic, doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const [slot, next] = await slots(doctor.user.id, dateIn(7));
    const res = await tryBook(patient, doctor.user.id, slot!.starts_at, { fields: { reason: "Check-up" } });
    expectStatus(res, 201);
    const a = res.body;
    expectFields(a, APPOINTMENT_FIELDS);
    assert.ok(res.headers.get("location")?.endsWith(`/appointments/${a.id}`), "Location must point at the appointment");
    assert.deepEqual([a.clinic_id, a.doctor_id, a.patient_id, a.status, a.reason], [clinic.id, doctor.user.id, patient.user.id, "booked", "Check-up"]);
    assert.deepEqual([a.starts_at, a.ends_at, a.local_start, a.time_zone], [slot!.starts_at, slot!.ends_at, slot!.local_start, slot!.time_zone]);
    assert.deepEqual((await api.get(`/appointments/${a.id}`, { token: patient.token })).body, a);
    assert.equal((await slots(doctor.user.id, dateIn(7)))[0]!.starts_at, next!.starts_at, "a taken slot is still offered");
  });

  it("understands other offsets, and refuses times without one", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const [slot] = await slots(doctor.user.id, dateIn(7));
    expectInvalid(await tryBook(patient, doctor.user.id, slot!.local_start), "starts_at");
    const shifted = `${new Date(Date.parse(slot!.starts_at) + 5 * 3_600_000).toISOString().slice(0, 19)}+05:00`;
    assert.ok(sameInstant((await book(patient, doctor.user.id, shifted)).starts_at, slot!.starts_at));
  });

  it("refuses times that are not a slot", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const first = Date.parse((await slots(doctor.user.id, dateIn(7)))[0]!.starts_at);
    const cases = { "between two slots": first + 10 * 60_000, "before opening": first - 30 * 60_000, "in the past": first - 14 * DAY_MS, "too far ahead": first + 500 * DAY_MS };
    for (const [name, at] of Object.entries(cases)) {
      const res = await tryBook(patient, doctor.user.id, new Date(at).toISOString());
      assert.equal(res.status, 422, `${name}: ${res.status}`);
      expectProblem(res, 422, "slot_not_offered");
    }
  });

  it("gives one slot to exactly one of 50 simultaneous requests", async () => {
    const [{ doctor }, patients] = await Promise.all([newPractice(), Promise.all(Array.from({ length: 10 }, newPatient))]);
    const [slot] = await slots(doctor.user.id, dateIn(7));
    const results = await burst(50, (i) => tryBook(patients[i % 10]!, doctor.user.id, slot!.starts_at));
    assert.deepEqual(statusCounts(results), { "201": 1, "409": 49 });
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "slot_taken");
    assert.deepEqual(await bookedWith(doctor), [slot!.starts_at]);
  });

  it("does not make neighbours wait for each other's slot", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const free = await slots(doctor.user.id, dateIn(7), dateIn(9));
    const results = await burst(free.length, (i) => tryBook(patient, doctor.user.id, free[i]!.starts_at));
    assert.deepEqual(statusCounts(results), { "201": free.length });
  });

  it("finds overlaps, not only equal start times", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const old = await slots(doctor.user.id, dateIn(7));
    await book(patient, doctor.user.id, old[1]!.starts_at); // 09:30 to 10:00
    await setSchedule(doctor.user.id, 60, everyDay("09:00", "12:00"));
    expectProblem(await tryBook(patient, doctor.user.id, old[0]!.starts_at), 409, "slot_taken"); // 09:00 to 10:00
    assert.deepEqual((await slots(doctor.user.id, dateIn(7))).map((s) => s.local_start.slice(11, 16)), ["10:00", "11:00"]);
    await book(patient, doctor.user.id, old[2]!.starts_at); // 10:00 only touches the first one
  });
});

describe("cancelling and moving", () => {
  it("frees the slot, once", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const [slot] = await slots(doctor.user.id, dateIn(7));
    const a = await book(patient, doctor.user.id, slot!.starts_at);
    const res = await cancel(patient, a.id);
    expectStatus(res, 200);
    assert.equal(res.body.status, "cancelled");
    expectProblem(await cancel(patient, a.id), 409, "already_cancelled");
    expectProblem(await move(patient, a.id, slot!.starts_at), 409, "already_cancelled");
    const again = await book(patient, doctor.user.id, slot!.starts_at);
    assert.notEqual(again.id, a.id);
  });

  it("keeps the old slot if the new one is taken", async () => {
    const [{ doctor }, patient, rival] = await Promise.all([newPractice(), newPatient(), newPatient()]);
    const free = await slots(doctor.user.id, dateIn(7));
    const mine = await book(patient, doctor.user.id, free[0]!.starts_at);
    await book(rival, doctor.user.id, free[1]!.starts_at);
    expectProblem(await move(patient, mine.id, free[1]!.starts_at), 409, "slot_taken");
    assert.equal((await api.get(`/appointments/${mine.id}`, { token: patient.token })).body.starts_at, free[0]!.starts_at);
    const moved = await move(patient, mine.id, free[2]!.starts_at);
    expectStatus(moved, 200);
    assert.deepEqual([moved.body.id, moved.body.starts_at, moved.body.local_start], [mine.id, free[2]!.starts_at, free[2]!.local_start]);
    await book(rival, doctor.user.id, free[0]!.starts_at); // free again
  });

  it("lets one of 20 appointments win when all move to the same slot", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const free = await slots(doctor.user.id, dateIn(7), dateIn(10));
    const mine = await Promise.all(free.slice(0, 20).map((s) => book(patient, doctor.user.id, s.starts_at)));
    const target = free[20]!.starts_at;
    assert.deepEqual(statusCounts(await burst(20, (i) => move(patient, mine[i]!.id, target))), { "200": 1, "409": 19 });
    const times = await bookedWith(doctor);
    assert.equal(times.length, 20, "an appointment was lost or doubled");
    assert.equal(new Set(times).size, 20);
    assert.ok(times.includes(target));
  });
});

/**
 * Milestone M8: reminders 24 h and 2 h before, once each. Run your service with two worker processes.
 * A slot that starts 24 h after the next full minute has its first reminder due at that minute, so this file takes about a minute.
 */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectStatus, mailpit, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  APPOINTMENT_FIELDS, book, dateIn, DAY_MS, everyDay, expectFields, localTime, newClinic, newPatient, newPractice, newStaff, setSchedule, slots, tryBook,
  type Appointment, type Session,
} from "./helpers.ts";

const MINUTE = 60_000;
const due = (a: Appointment) => a.reminders.map((r) => [r.lead_seconds, (Date.parse(a.starts_at) - Date.parse(r.due_at)) / 1000]);
const states = (a: Appointment) => a.reminders.map((r) => r.status);
const read = async (who: Session, id: string) => (await api.get<Appointment>(`/appointments/${id}`, { token: who.token })).body;

before(async () => {
  await requireService();
});

describe("planned reminders", () => {
  it("are due 24 h and 2 h before the start", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const a = await book(patient, doctor.user.id, (await slots(doctor.user.id, dateIn(7)))[0]!.starts_at);
    expectFields(a, APPOINTMENT_FIELDS);
    assert.deepEqual(due(a), [[86400, 86400], [7200, 7200]]);
    assert.deepEqual(states(a), ["pending", "pending"]);
  });

  it("move with the appointment and end with it", async () => {
    const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
    const free = await slots(doctor.user.id, dateIn(7));
    const a = await book(patient, doctor.user.id, free[0]!.starts_at);
    const moved = await api.post<Appointment>(`/appointments/${a.id}/reschedule`, { token: patient.token, json: { starts_at: free[3]!.starts_at } });
    assert.deepEqual(due(moved.body), [[86400, 86400], [7200, 7200]]);
    const gone = await api.post<Appointment>(`/appointments/${a.id}/cancel`, { token: patient.token });
    assert.deepEqual(states(gone.body), ["cancelled", "cancelled"]);
  });
});

describe("sent reminders", () => {
  it("reach the right people exactly once, with the clinic's local time", { timeout: 150_000 }, async (t) => {
    // Etc/GMT-5 is UTC+5. Pick a zone where it is about noon, so that the opening hours do not cross midnight.
    const shift = 12 - new Date().getUTCHours();
    const clinic = await newClinic(shift === 0 ? "UTC" : `Etc/GMT${shift > 0 ? `-${shift}` : `+${-shift}`}`);
    const people = await Promise.all(Array.from({ length: 5 }, newPatient));
    const [normal, cancelled, moved, late, retried] = people as [Session, Session, Session, Session, Session];
    const doctors = await Promise.all(people.map(() => newStaff(clinic, "doctor")));

    // At least 12 s to book everything before the reminder is due.
    const dueAt = Math.ceil((Date.now() + 12_000) / MINUTE) * MINUTE;
    const start = new Date(dueAt + DAY_MS).toISOString();
    const opening = (ms: number) => localTime(new Date(ms), clinic.time_zone).slice(11, 16);
    await Promise.all(doctors.map((d) => setSchedule(d.user.id, 5, everyDay(opening(dueAt - 20 * MINUTE), opening(dueAt + 60 * MINUTE)))));
    const doctor = (i: number) => doctors[i]!.user.id;

    const a = await book(normal, doctor(0), start);
    const b = await book(cancelled, doctor(1), start);
    expectStatus(await api.post(`/appointments/${b.id}/cancel`, { token: cancelled.token }), 200);
    const c = await book(moved, doctor(2), start);
    expectStatus(await api.post(`/appointments/${c.id}/reschedule`, { token: moved.token, json: { starts_at: new Date(dueAt + DAY_MS + 40 * MINUTE).toISOString() } }), 200);
    const d = await book(late, doctor(3), new Date(dueAt + DAY_MS - 15 * MINUTE).toISOString()); // starts in less than 24 h
    assert.deepEqual(states(d), ["skipped", "pending"]);
    const idempotencyKey = uniq("key");
    await burst(5, () => tryBook(retried, doctor(4), start, { idempotencyKey }));
    assert.ok(Date.now() < dueAt, "setting up took too long. Run this file alone");

    const [mail] = await mailpit.waitFor(normal.user.email, 1, dueAt - Date.now() + 60_000);
    const delay = Date.now() - dueAt;
    assert.ok(delay >= -1000, "the reminder was sent too early");
    t.diagnostic(`the reminder arrived ${(delay / 1000).toFixed(1)} s after it was due`);
    await mailpit.waitFor(retried.user.email, 1, 60_000);

    const local = localTime(start, clinic.time_zone);
    assert.ok(mail!.Subject.includes(local.slice(0, 10)) && mail!.Subject.includes(local.slice(11, 16)), `the subject needs ${local.slice(0, 10)} and ${local.slice(11, 16)}: ${mail!.Subject}`);
    const text = (await mailpit.read(mail!.ID)).Text;
    assert.ok(text.includes(a.id) && text.includes(clinic.name), "the text needs the appointment ID and the clinic's name");
    await waitFor(async () => states(await read(normal, a.id))[0] === "sent", { what: "the reminder status sent" });
    assert.equal(states(await read(normal, a.id))[1], "pending");

    await sleep(8000); // time for a second worker to make the mistake
    const received = Object.fromEntries(await Promise.all(Object.entries({ normal, cancelled, moved, late, retried }).map(async ([name, who]) => [name, (await mailpit.to(who.user.email)).length])));
    assert.deepEqual(received, { normal: 1, cancelled: 0, moved: 0, late: 0, retried: 1 });
  });
});

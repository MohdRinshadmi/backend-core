/** Milestones M3 to M5: who may do what. Run one milestone with --test-name-pattern "M3". */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, requireService, uniq, uniqEmail, type ApiResponse } from "../../tools/acceptance-kit.ts";
import {
  admin, appointmentsOf, BERLIN, book, dateIn, everyDay, expectFields, newClinic, newPatient, newPractice, newStaff, PASSWORD, slots, tryBook,
  type Session,
} from "./helpers.ts";

before(() => requireService());

/** One line per caller: the expected status. 401, 403 and 404 must also be correct problem details. */
async function matrix(expected: Record<string, number>, callers: Record<string, Session | null>, call: (token?: string) => Promise<ApiResponse>) {
  const actual: Record<string, number> = {};
  for (const name of Object.keys(expected)) {
    const res = await call(callers[name]?.token);
    actual[name] = res.status;
    if (res.status >= 400) expectProblem(res, res.status);
  }
  assert.deepEqual(actual, expected);
}

async function everybody() {
  const [clinic, otherClinic] = await Promise.all([newClinic(), newClinic()]);
  const [patient, otherPatient, doctor, colleague, receptionist, otherReceptionist, boss] = await Promise.all([
    newPatient(), newPatient(), newStaff(clinic, "doctor"), newStaff(clinic, "doctor"), newStaff(clinic, "receptionist"), newStaff(otherClinic, "receptionist"), admin(),
  ]);
  return { clinic, otherClinic, callers: { anonymous: null, patient, otherPatient, doctor, colleague, receptionist, otherReceptionist, admin: boss } };
}

describe("M3: clinics and staff", () => {
  it("M3: only admins create clinics", async () => {
    const { callers } = await everybody();
    await matrix({ anonymous: 401, patient: 403, doctor: 403, receptionist: 403, admin: 201 }, callers,
      (token) => api.post("/clinics", { token, json: { name: uniq("Clinic"), time_zone: BERLIN } }));
  });

  it("M3: only admins create staff", async () => {
    const { clinic, callers } = await everybody();
    await matrix({ anonymous: 401, patient: 403, doctor: 403, receptionist: 403, admin: 201 }, callers,
      (token) => api.post(`/clinics/${clinic.id}/staff`, { token, json: { email: uniqEmail(), password: PASSWORD, full_name: "New", role: "receptionist" } }));
  });

  it("M3: checks permission before validating the body", async () => {
    const patient = await newPatient();
    expectProblem(await api.post("/clinics", { token: patient.token, json: { nonsense: true } }), 403, "forbidden");
  });

  it("M3: validates clinics and staff", async () => {
    const { token } = await admin();
    const clinic = await newClinic();
    for (const time_zone of ["Mars/Olympus", "+01:00", ""]) expectInvalid(await api.post("/clinics", { token, json: { name: "X", time_zone } }), "time_zone");
    const staff = (json: object) => api.post(`/clinics/${clinic.id}/staff`, { token, json: { email: uniqEmail(), password: PASSWORD, full_name: "X", ...json } });
    expectInvalid(await staff({ role: "doctor" }), "specialty");
    expectInvalid(await staff({ role: "receptionist", specialty: "general" }), "specialty");
    expectInvalid(await staff({ role: "admin" }), "role");
    expectProblem(await api.post("/clinics/unknown/staff", { token, json: { email: uniqEmail(), password: PASSWORD, full_name: "X", role: "receptionist" } }), 404);
  });

  it("M3: lists clinics and doctors publicly, without private data", async () => {
    const { clinic, callers } = await everybody();
    const created = await api.get(`/clinics/${clinic.id}`);
    expectStatus(created, 200);
    expectFields(created.body, "id name time_zone created_at");
    const doctors = await api.get(`/doctors?clinic_id=${clinic.id}`);
    expectStatus(doctors, 200);
    assert.deepEqual(doctors.body.data.map((d: { id: string }) => d.id).sort(), [callers.doctor.user.id, callers.colleague.user.id].sort());
    expectFields(doctors.body.data[0], "id clinic_id full_name specialty"); // no email address
  });
});

describe("M4: schedules", () => {
  it("M4: the doctor, the clinic's reception and admins change a schedule", async () => {
    const { callers } = await everybody();
    await matrix({ anonymous: 401, patient: 403, colleague: 403, otherReceptionist: 403, doctor: 200, receptionist: 200, admin: 200 }, callers,
      (token) => api.put(`/doctors/${callers.doctor.user.id}/schedule`, { token, json: { slot_minutes: 30, weekly: everyDay("09:00", "12:00") } }));
  });
});

describe("M5: appointments", () => {
  async function appointment() {
    const { callers } = await everybody();
    const doctorId = callers.doctor.user.id;
    expectStatus(await api.put(`/doctors/${doctorId}/schedule`, { token: callers.doctor.token, json: { slot_minutes: 30, weekly: everyDay("09:00", "12:00") } }), 200);
    const free = await slots(doctorId, dateIn(7));
    const a = await book(callers.patient, doctorId, free[0]!.starts_at);
    return { callers, doctorId, free, a };
  }

  it("M5: hides other people's appointments with 404, not 403", async () => {
    const { callers, a } = await appointment();
    await matrix({ anonymous: 401, patient: 200, otherPatient: 404, doctor: 200, colleague: 404, receptionist: 200, otherReceptionist: 404, admin: 200 }, callers,
      (token) => api.get(`/appointments/${a.id}`, { token }));
    expectProblem(await api.get("/appointments/unknown", { token: callers.patient.token }), 404, "not_found");
  });

  it("M5: shows each caller only their appointments in lists", async () => {
    const { callers, doctorId, a } = await appointment();
    const sees = async (who: Session) => (await appointmentsOf(who, `&doctor_id=${doctorId}`)).map((x) => x.id);
    for (const who of ["patient", "doctor", "receptionist", "admin"] as const) assert.deepEqual(await sees(callers[who]), [a.id], who);
    for (const who of ["otherPatient", "colleague", "otherReceptionist"] as const) assert.deepEqual(await sees(callers[who]), [], who);
  });

  it("M5: nobody else can cancel or move it", async () => {
    const { callers, free, a } = await appointment();
    const refused = { anonymous: 401, otherPatient: 404, colleague: 404, otherReceptionist: 404 };
    await matrix(refused, callers, (token) => api.post(`/appointments/${a.id}/cancel`, { token }));
    await matrix(refused, callers, (token) => api.post(`/appointments/${a.id}/reschedule`, { token, json: { starts_at: free[1]!.starts_at } }));
    expectStatus(await api.post(`/appointments/${a.id}/reschedule`, { token: callers.receptionist.token, json: { starts_at: free[1]!.starts_at } }), 200);
    expectStatus(await api.post(`/appointments/${a.id}/cancel`, { token: callers.doctor.token }), 200);
  });

  it("M5: reception books for a patient, patients only for themselves", async () => {
    const { callers, doctorId, free } = await appointment();
    const fields = { patient_id: callers.otherPatient.user.id };
    const at = (i: number) => free[i]!.starts_at;
    expectProblem(await tryBook(callers.patient, doctorId, at(1), { fields }), 403, "forbidden");
    expectProblem(await tryBook(callers.doctor, doctorId, at(1), { fields }), 403, "forbidden");
    expectProblem(await tryBook(callers.otherReceptionist, doctorId, at(1), { fields }), 403, "forbidden");
    expectInvalid(await tryBook(callers.receptionist, doctorId, at(1)), "patient_id");
    expectInvalid(await tryBook(callers.receptionist, doctorId, at(1), { fields: { patient_id: callers.colleague.user.id } }), "patient_id"); // not a patient
    const booked = await book(callers.receptionist, doctorId, at(1), fields);
    assert.equal(booked.patient_id, callers.otherPatient.user.id);
    expectStatus(await api.get(`/appointments/${booked.id}`, { token: callers.otherPatient.token }), 200);
  });

  it("M5: unknown doctors are a validation error", async () => {
    const { doctor } = await newPractice();
    const patient = await newPatient();
    expectInvalid(await tryBook(patient, "unknown", (await slots(doctor.user.id, dateIn(7)))[0]!.starts_at), "doctor_id");
  });
});

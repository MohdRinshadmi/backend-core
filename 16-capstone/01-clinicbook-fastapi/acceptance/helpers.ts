/** Builds clinics, staff, patients and appointments through the public API. Every test makes its own, so files run in parallel. */
import assert from "node:assert/strict";
import { api, collectPages, env, expectStatus, uniq, uniqEmail, type ApiResponse, type RequestOptions } from "../../tools/acceptance-kit.ts";

export const PASSWORD = "correct horse battery";
export const BERLIN = "Europe/Berlin";

export interface User { id: string; email: string; full_name: string; role: string; clinic_id: string | null; created_at: string }
export interface Session { user: User; token: string; refresh: string }
export interface Clinic { id: string; name: string; time_zone: string; created_at: string }
export interface Slot { starts_at: string; ends_at: string; local_start: string; time_zone: string }
export interface Window { weekday: number; start_time: string; end_time: string }
export interface Appointment {
  id: string; clinic_id: string; doctor_id: string; patient_id: string; starts_at: string; ends_at: string; local_start: string;
  time_zone: string; status: "booked" | "cancelled"; reason: string | null; created_at: string; updated_at: string;
  reminders: { lead_seconds: number; due_at: string; status: "pending" | "sent" | "skipped" | "cancelled" }[];
}

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const APPOINTMENT_FIELDS = "id clinic_id doctor_id patient_id starts_at ends_at local_start time_zone status reason reminders created_at updated_at";

// ---------- accounts ----------

export function refreshCookie(res: ApiResponse): { value: string; attributes: string[] } {
  const line = res.headers.getSetCookie().find((c) => c.startsWith("refresh_token="));
  assert.ok(line, "the response must set the refresh_token cookie");
  const [pair, ...attributes] = line.split(/;\s*/);
  return { value: pair!.slice("refresh_token=".length), attributes: attributes.map((a) => a.toLowerCase()) };
}

export const refreshWith = (value: string) => api.post("/auth/refresh", { headers: { cookie: `refresh_token=${value}` } });

export async function login(email: string, password = PASSWORD): Promise<Session> {
  const res = await api.post("/auth/login", { json: { email, password } });
  expectStatus(res, 200);
  const token: string = res.body.access_token;
  const me = await api.get<User>("/me", { token });
  expectStatus(me, 200);
  return { user: me.body, token, refresh: refreshCookie(res).value };
}

export async function newPatient(): Promise<Session> {
  const email = uniqEmail("patient");
  expectStatus(await api.post("/auth/register", { json: { email, password: PASSWORD, full_name: "Pat Example" } }), 201);
  return login(email);
}

let adminSession: Promise<Session> | undefined;
export function admin(): Promise<Session> {
  adminSession ??= login(env("ADMIN_EMAIL", "admin@clinicbook.test"), env("ADMIN_PASSWORD", "admin-password-for-tests"));
  return adminSession;
}

// ---------- clinics and schedules ----------

export async function newClinic(time_zone = BERLIN): Promise<Clinic> {
  const res = await api.post<Clinic>("/clinics", { token: (await admin()).token, json: { name: uniq("Clinic"), time_zone } });
  expectStatus(res, 201);
  return res.body;
}

export async function newStaff(clinic: Clinic, role: "doctor" | "receptionist", extra: Record<string, unknown> = {}): Promise<Session> {
  const email = uniqEmail(role);
  const json = { email, password: PASSWORD, full_name: `Sam ${role}`, role, ...(role === "doctor" ? { specialty: "general" } : {}), ...extra };
  expectStatus(await api.post(`/clinics/${clinic.id}/staff`, { token: (await admin()).token, json }), 201);
  return login(email);
}

export const everyDay = (start_time: string, end_time: string): Window[] => [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, start_time, end_time }));

export async function setSchedule(doctorId: string, slot_minutes: number, weekly: Window[]): Promise<void> {
  expectStatus(await api.put(`/doctors/${doctorId}/schedule`, { token: (await admin()).token, json: { slot_minutes, weekly } }), 200);
}

/** A clinic with one doctor who works 09:00–12:00 every day in 30 min slots: 6 slots a day. */
export async function newPractice(time_zone = BERLIN): Promise<{ clinic: Clinic; doctor: Session }> {
  const clinic = await newClinic(time_zone);
  const doctor = await newStaff(clinic, "doctor");
  await setSchedule(doctor.user.id, 30, everyDay("09:00", "12:00"));
  return { clinic, doctor };
}

export const slots = (doctorId: string, from: string, to = from) => collectPages<Slot>(`/doctors/${doctorId}/slots?from=${from}&to=${to}&limit=100`);

// ---------- appointments ----------

export const tryBook = (who: Session, doctorId: string, starts_at: string, opts: RequestOptions & { fields?: object } = {}) => {
  const { fields, ...rest } = opts;
  return api.post<Appointment>("/appointments", { token: who.token, json: { doctor_id: doctorId, starts_at, ...fields }, ...rest });
};

export async function book(who: Session, doctorId: string, starts_at: string, fields: object = {}): Promise<Appointment> {
  const res = await tryBook(who, doctorId, starts_at, { fields });
  expectStatus(res, 201);
  return res.body;
}

export const appointmentsOf = (who: Session, query = "") => collectPages<Appointment>(`/appointments?limit=100${query}`, { token: who.token });

// ---------- time ----------

export const DAY_MS = 86_400_000;

/** The wall clock in a time zone, as YYYY-MM-DDTHH:MM:SS. */
export function localTime(at: Date | string, time_zone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: time_zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(at));
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}

/** The date n days from now at the clinic. */
export const dateIn = (days: number, time_zone = BERLIN) => localTime(new Date(Date.now() + days * DAY_MS), time_zone).slice(0, 10);

export const sameInstant = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();

/** Creates garages, gateways and drivers in ParkPulse, and sends readings like the sensors do. Every test makes its own data. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { randomInt } from "node:crypto";
import { promisify } from "node:util";
import { api, collectPages, config, env, expectStatus, request, uniq, uniqEmail, type ApiResponse, type RequestOptions } from "../../tools/acceptance-kit.ts";

export type SpotStatus = "free" | "occupied" | "reserved" | "unknown";
export interface Occupancy { garage_id: string; total: number; free: number; occupied: number; reserved: number; unknown: number; version: string; as_of: string }
export interface Garage { id: string; name: string; latitude: number; longitude: number; created_at: string; occupancy: Occupancy }
export interface GarageNearby extends Garage { distance_m: number }
export interface Spot { id: string; garage_id: string; level: string; label: string; status: SpotStatus; last_reading_at: string | null }
export interface Reading { spot_id: string; occupied: boolean; recorded_at: string }
export interface BatchResult { stored: number; duplicates: number; rejected: { index: number; code: string }[] }
export interface StoredReading extends Reading { received_at: string }
export interface UsageHour { hour: string; readings: number; occupied_percent: number }
export interface Reservation { id: string; garage_id: string; spot: { id: string; level: string; label: string }; status: "held" | "arrived" | "expired" | "cancelled"; created_at: string; expires_at: string; ended_at: string | null }
export interface Partition { name: string; from: string; to: string; size_bytes: number }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const GARAGE_FIELDS = "id name latitude longitude created_at occupancy";
export const OCCUPANCY_FIELDS = "garage_id total free occupied reserved unknown version as_of";
export const SPOT_FIELDS = "id garage_id level label status last_reading_at";
export const RESERVATION_FIELDS = "id garage_id spot status created_at expires_at ended_at";

/** These must have the same values as in your service. */
export const HOLD = Number(env("HOLD_SECONDS", "8"));
export const SILENT = Number(env("SENSOR_SILENT_SECONDS", "20"));
export const REQUEST_TIMEOUT_MS = Number(env("REQUEST_TIMEOUT_MS", "2000"));
export const SHUTDOWN_DELAY_MS = Number(env("SHUTDOWN_DELAY_MS", "1000"));

/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }
export const ago = (seconds: number): string => new Date(Date.now() - seconds * 1000).toISOString();
export const DAY = 86_400;

// ---------- drivers ----------

const PASSWORD = "correct horse battery";
export const registration = (fields: object = {}) => ({ email: uniqEmail("driver"), password: PASSWORD, display_name: "Dana Driver", ...fields });
export class Driver {
  constructor(readonly id: string, readonly email: string, readonly token: string) {}
  send = <T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> => request<T>(method, path, { token: this.token, ...opts });
  get = <T = any>(path: string) => this.send<T>("GET", path);
  delete = (path: string) => this.send("DELETE", path);
  reserve = (garage_id: string, idempotencyKey?: string) => this.send<Reservation>("POST", "/reservations", { json: { garage_id }, ...(idempotencyKey ? { idempotencyKey } : {}) });
  reservation = async (id: string): Promise<Reservation> => ok(await this.get<Reservation>(`/reservations/${id}`));
  all = <T>(path: string): Promise<T[]> => collectPages<T>(path, { token: this.token });
}
export async function newDriver(): Promise<Driver> {
  const json = registration();
  const user = ok(await api.post<{ id: string }>("/auth/register", { json, timeoutMs: 30_000 }), 201);
  const { access_token } = ok(await api.post<{ access_token: string }>("/auth/login", { json: { email: json.email, password: PASSWORD }, timeoutMs: 30_000 }));
  return new Driver(user.id, json.email, access_token);
}
/** Eight at a time, because hashing passwords is slow on purpose. */
export async function crowd(n: number): Promise<Driver[]> {
  const out: Driver[] = [];
  while (out.length < n) out.push(...(await Promise.all(Array.from({ length: Math.min(8, n - out.length) }, newDriver))));
  return out;
}

// ---------- operators and garages ----------

export const OPERATOR_KEY = env("OPERATOR_KEY", "only-for-acceptance-tests");
export const operator = {
  get: <T = any>(path: string, opts?: RequestOptions) => api.get<T>(path, { apiKey: OPERATOR_KEY, ...opts }),
  post: <T = any>(path: string, json: unknown) => api.post<T>(path, { apiKey: OPERATOR_KEY, json }),
  delete: (path: string) => api.delete(path, { apiKey: OPERATOR_KEY }),
};
/** A random place, so that a search finds only the garages of one test. */
export const somewhere = () => ({ latitude: randomInt(-6_000_000, 6_000_000) / 100_000, longitude: randomInt(-17_000_000, 17_000_000) / 100_000 });
export const garageInput = (fields: object = {}) => ({ name: uniq("Garage"), ...somewhere(), levels: [{ name: "P1", spots: 3 }], ...fields });
export const newGarage = async (fields?: object): Promise<Garage> => ok(await operator.post<Garage>("/garages", garageInput(fields)), 201);

export class Gateway {
  constructor(readonly id: string, readonly key: string) {}
  send = (readings: unknown[], timeoutMs?: number) => api.post<BatchResult>("/telemetry/batches", { apiKey: this.key, json: { readings }, ...(timeoutMs ? { timeoutMs } : {}) });
  /** Sends readings, and expects that all of them are new. */
  async store(readings: Reading[]): Promise<void> {
    assert.deepEqual(ok(await this.send(readings)), { stored: readings.length, duplicates: 0, rejected: [] });
  }
}
export async function newGateway(garageId: string): Promise<Gateway> {
  const g = ok(await operator.post<{ id: string; api_key: string }>(`/garages/${garageId}/gateways`, { name: "Box at the entrance" }), 201);
  return new Gateway(g.id, g.api_key);
}
export const reading = (spot: { id: string }, occupied: boolean, recorded_at = ago(0)): Reading => ({ spot_id: spot.id, occupied, recorded_at });
export const spotsOf = (garageId: string): Promise<Spot[]> => collectPages<Spot>(`/garages/${garageId}/spots?limit=100`);
export const occupancy = async (garageId: string): Promise<Occupancy> => ok(await api.get<Occupancy>(`/garages/${garageId}/occupancy`));
export const numbers = (o: Occupancy) => ({ free: o.free, occupied: o.occupied, reserved: o.reserved, unknown: o.unknown });

export interface Place { garage: Garage; spots: Spot[]; gateway: Gateway }
/** A garage with a gateway. With "free", every sensor has just said that its spot is empty. */
export async function newPlace(spotCount: number, first: "free" | "silent" = "free"): Promise<Place> {
  const garage = await newGarage({ levels: [{ name: "P1", spots: spotCount }] });
  const [spots, gateway] = await Promise.all([spotsOf(garage.id), newGateway(garage.id)]);
  if (first === "free") await gateway.store(spots.map((s) => reading(s, false)));
  return { garage, spots, gateway };
}

// ---------- clients that leave ----------

/** Starts a request that the client gives up. Resolves with true if there was no answer before. */
export async function leaveAfter(ms: number, method: string, path: string, headers: Record<string, string> = {}, json?: unknown): Promise<boolean> {
  try {
    const res = await fetch(`${config.baseUrl}${path}`, {
      method, headers: { ...headers, ...(json === undefined ? {} : { "content-type": "application/json" }) },
      ...(json === undefined ? {} : { body: JSON.stringify(json) }), signal: AbortSignal.timeout(ms),
    });
    await res.arrayBuffer();
    return false;
  } catch (e) {
    if ((e as Error).name === "TimeoutError") return true;
    throw e;
  }
}

// ---------- numbers and commands ----------

export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}
const run = promisify(exec);
/** Runs one of the optional commands, for example API_STOP_CMD. Returns its output. */
export const command = (name: string): string | undefined => process.env[name]?.trim() || undefined;
export async function runCommand(cmd: string): Promise<string> { return (await run(cmd, { timeout: 90_000 })).stdout; }

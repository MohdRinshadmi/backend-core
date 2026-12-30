/** Creates people, courses and videos in LearnLoop, reads playlists, and talks to RabbitMQ. Every test makes its own data. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { api, collectPages, env, expectStatus, request, uniq, uniqEmail, waitFor, type ApiResponse, type RequestOptions } from "../../tools/acceptance-kit.ts";

export interface Money { amount_minor: number; currency: string }
export interface CourseSummary { id: string; title: string; description: string; price: Money; status: "draft" | "published"; instructor: { id: string; display_name: string }; lesson_count: number; duration_seconds: number; created_at: string; published_at: string | null }
export interface Course extends CourseSummary { lessons: { id: string; title: string; position: number; free_preview: boolean; duration_seconds: number | null }[] }
export interface Step { name: string; status: "waiting" | "running" | "retrying" | "done" | "skipped" | "failed"; attempts: number; percent: number; started_at: string | null; finished_at: string | null }
export interface Video { id: string; lesson_id: string; status: "processing" | "ready" | "failed"; duration_seconds: number | null; width: number | null; height: number | null; failure: { code: string; message: string } | null; steps: Step[]; created_at: string; ready_at: string | null }
export interface Lesson { id: string; course_id: string; title: string; position: number; free_preview: boolean; video: Video | null; next_video: Video | null; created_at: string }
export interface Upload { id: string; lesson_id: string; status: "uploading" | "completed" | "cancelled" | "expired"; file_name: string; size: number; part_size: number; part_count: number; uploaded_parts: { part_number: number; size: number }[]; video_id: string | null; created_at: string; expires_at: string }
export interface Playback { video_id: string; manifest_url: string; poster_url: string; expires_at: string }
export interface Enrollment { id: string; course_id: string; status: "active" | "cancelled"; list_price: Money; price: Money; coupon_code: string | null; refundable_until: string; created_at: string; cancelled_at: string | null }
export interface Coupon { id: string; course_id: string; code: string; percent_off: number; max_redemptions: number; expires_at: string | null; redeemed: number; active: boolean; created_at: string }
export interface Progress { lesson_id: string; position_seconds: number; watched_seconds: number; completed: boolean; updated_at: string | null }
export interface DeadLetter { id: string; queue: string; reason: string; video_id: string | null; step: string | null; attempts: number; error: string; payload: string; died_at: string; replayed_at: string | null }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const SUMMARY_FIELDS = "id title description price status instructor lesson_count duration_seconds created_at published_at";
export const COURSE_FIELDS = `${SUMMARY_FIELDS} lessons`;
export const LESSON_FIELDS = "id course_id title position free_preview video next_video created_at";
export const UPLOAD_FIELDS = "id lesson_id status file_name size part_size part_count uploaded_parts video_id created_at expires_at";
export const VIDEO_FIELDS = "id lesson_id status duration_seconds width height failure steps created_at ready_at";
export const STEP_FIELDS = "name status attempts percent started_at finished_at";
export const PLAYBACK_FIELDS = "video_id manifest_url poster_url expires_at";
export const ENROLLMENT_FIELDS = "id course_id status list_price price coupon_code refundable_until created_at cancelled_at";
export const COUPON_FIELDS = "id course_id code percent_off max_redemptions expires_at redeemed active created_at";
export const PROGRESS_FIELDS = "lesson_id position_seconds watched_seconds completed updated_at";
export const DEAD_LETTER_FIELDS = "id queue reason video_id step attempts error payload died_at replayed_at";
export const STEPS = ["probe", "transcode_360", "transcode_540", "transcode_720", "thumbnails", "publish"];

const MiB = 1024 * 1024;
/** These must have the same values as in your service. */
export const PART_BYTES = Number(env("UPLOAD_PART_BYTES", String(5 * MiB)));
export const MAX_VIDEO = Number(env("MAX_VIDEO_BYTES", String(100 * MiB)));
export const PART_URL_TTL = Number(env("PART_URL_TTL_SECONDS", "5"));
export const UPLOAD_TTL = Number(env("UPLOAD_TTL_SECONDS", "20"));
export const PLAYBACK_TTL = Number(env("PLAYBACK_TTL_SECONDS", "8"));
export const REFUND = Number(env("REFUND_SECONDS", "20"));
export const FLUSH_MS = Number(env("PROGRESS_FLUSH_MS", "2000"));
export const BUFFER_MAX = Number(env("PROGRESS_BUFFER_MAX", "50"));

// ---------- people ----------

const PASSWORD = "correct horse battery";
export class Person {
  constructor(readonly id: string, readonly email: string, readonly name: string, readonly token: string) {}
  send = <T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> => request<T>(method, path, { token: this.token, ...opts });
  get = <T = any>(path: string, opts?: RequestOptions) => this.send<T>("GET", path, opts);
  post = <T = any>(path: string, json?: unknown, opts?: RequestOptions) => this.send<T>("POST", path, { ...(json === undefined ? {} : { json }), ...opts });
  put = <T = any>(path: string, json: unknown) => this.send<T>("PUT", path, { json });
  patch = <T = any>(path: string, json: unknown) => this.send<T>("PATCH", path, { json });
  delete = (path: string) => this.send("DELETE", path);
  all = <T>(path: string): Promise<T[]> => collectPages<T>(path, { token: this.token });
}
export const registration = (fields: object = {}) => ({ email: uniqEmail("person"), password: PASSWORD, display_name: "Pat Person", ...fields });
/** The body, after a check of the status. */
export function ok<T>(res: ApiResponse<T>, status = 200): T { expectStatus(res, status); return res.body; }
export async function newPerson(display_name = "Pat Person"): Promise<Person> {
  const json = registration({ display_name });
  const user = ok(await api.post<{ id: string }>("/auth/register", { json, timeoutMs: 30_000 }), 201);
  const { access_token } = ok(await api.post<{ access_token: string }>("/auth/login", { json: { email: json.email, password: PASSWORD }, timeoutMs: 30_000 }));
  return new Person(user.id, json.email, display_name, access_token);
}
/** Runs the work in small groups, so that preparing data is not a load test. Hashing passwords is slow on purpose. */
export async function inGroups<T, R>(items: T[], size: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map((x, k) => fn(x, i + k)))));
  return out;
}
export const crowd = (n: number): Promise<Person[]> => inGroups(Array.from({ length: n }), 8, () => newPerson());

// ---------- courses ----------

export const courseInput = (fields: object = {}) => ({ title: uniq("Course"), description: "How to repair a bicycle", price: { amount_minor: 4900, currency: "EUR" }, ...fields });
export const newCourse = async (p: Person, fields?: object): Promise<Course> => ok(await p.post<Course>("/courses", courseInput(fields)), 201);
export const newLesson = async (p: Person, courseId: string, fields: object = {}): Promise<Lesson> => ok(await p.post<Lesson>(`/courses/${courseId}/lessons`, { title: "First lesson", ...fields }), 201);
export const getLesson = async (p: Person, id: string): Promise<Lesson> => ok(await p.get<Lesson>(`/lessons/${id}`));
export const enroll = (p: Person, course_id: string, coupon_code?: string) => p.post<Enrollment>("/enrollments", { course_id, ...(coupon_code === undefined ? {} : { coupon_code }) });

// ---------- videos ----------

const file = (name: string) => readFileSync(new URL(`./videos/${name}.mp4`, import.meta.url));
/** sample: 12 s, 1280x720, with sound. silent: 4 s, 320x180, without sound. long: 5 min, 1280x720, for tests that need time. */
export type Sample = "sample" | "silent" | "long";
/** Each call gives another file with the same picture: a random "free" box at the end of an MP4 is ignored by every player. */
export function videoFile(name: Sample, minSize = 0): Buffer {
  const bytes = file(name);
  const box = randomBytes(Math.max(64, minSize - bytes.length));
  box.writeUInt32BE(box.length, 0);
  box.write("free", 4, "latin1");
  return Buffer.concat([bytes, box]);
}
export async function newUpload(p: Person, lessonId: string, size: number, fields: object = {}): Promise<Upload> {
  return ok(await p.post<Upload>(`/lessons/${lessonId}/uploads`, { file_name: "holiday.mp4", size, ...fields }), 201);
}
export interface PartUrl { part_number: number; size: number; url: string; expires_at: string }
export const sign = async (p: Person, uploadId: string, part_numbers: number[]): Promise<PartUrl[]> => ok(await p.post<{ data: PartUrl[] }>(`/uploads/${uploadId}/part-urls`, { part_numbers })).data;
/** Sends bytes straight to the object storage, like a browser. Returns only the status, because the answer is not yours. */
export async function putPart(url: string, bytes: Uint8Array): Promise<number> {
  const res = await fetch(url, { method: "PUT", body: new Uint8Array(bytes), signal: AbortSignal.timeout(30_000) });
  await res.arrayBuffer();
  return res.status;
}
export const partOf = (bytes: Buffer, u: Upload, n: number) => bytes.subarray((n - 1) * u.part_size, n * u.part_size);
export async function sendParts(p: Person, u: Upload, bytes: Buffer, numbers = Array.from({ length: u.part_count }, (_, i) => i + 1)): Promise<void> {
  for (const part of await sign(p, u.id, numbers)) assert.equal(await putPart(part.url, partOf(bytes, u, part.part_number)), 200, `the storage refused part ${part.part_number}`);
}
export const complete = (p: Person, uploadId: string) => p.post<Video>(`/uploads/${uploadId}/complete`, undefined, { timeoutMs: 30_000 });
/** Uploads a file, and does not wait for the workers. */
export async function uploadVideo(p: Person, lessonId: string, bytes: Buffer, fields: object = {}): Promise<Video> {
  const u = await newUpload(p, lessonId, bytes.length, fields);
  await sendParts(p, u, bytes);
  return ok(await complete(p, u.id), 202);
}
export const getVideo = async (p: Person, id: string): Promise<Video> => ok(await p.get<Video>(`/videos/${id}`));
export const stepOf = (v: Video, name: string): Step => v.steps.find((s) => s.name === name)!;
/** Waits until nothing happens to the video any more. */
export const settled = (p: Person, id: string, timeoutMs = 120_000): Promise<Video> =>
  waitFor(async () => { const v = await getVideo(p, id); return v.status !== "processing" && v; }, { timeoutMs, intervalMs: 300, what: `video ${id} to be processed. Are the workers running?` });
export async function readyVideo(p: Person, lessonId: string, name: Sample = "silent"): Promise<Video> {
  const v = await settled(p, (await uploadVideo(p, lessonId, videoFile(name))).id);
  assert.equal(v.status, "ready", `the video failed: ${JSON.stringify(v.failure)}`);
  return v;
}
export interface Published { teacher: Person; course: Course; lesson: Lesson }
/** A published course with one lesson. */
export async function newPublished(name: Sample = "silent", fields: object = {}, lessonFields: object = {}): Promise<Published> {
  const teacher = await newPerson("Tara Teacher");
  const { id } = await newCourse(teacher, fields);
  const lesson = await newLesson(teacher, id, lessonFields);
  await readyVideo(teacher, lesson.id, name);
  return { teacher, course: ok(await teacher.patch<Course>(`/courses/${id}`, { status: "published" })), lesson };
}

// ---------- the player ----------

export interface CdnFile { status: number; headers: Headers; bytes: Buffer }
export async function fetchFile(url: string, headers: Record<string, string> = {}): Promise<CdnFile> {
  const res = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(15_000) });
  return { status: res.status, headers: res.headers, bytes: Buffer.from(await res.arrayBuffer()) };
}
export const play = async (p: Person, lessonId: string): Promise<Playback> => ok(await p.post<Playback>(`/lessons/${lessonId}/playback`), 201);
export interface Rendition { url: string; bandwidth: number; width: number; height: number }
export interface MediaPlaylist { vod: boolean; ended: boolean; target: number; init: string | null; segments: { url: string; seconds: number }[] }
async function playlist(url: string): Promise<string[]> {
  const res = await fetchFile(url);
  assert.equal(res.status, 200, `the playlist ${url} gave ${res.status}`);
  assert.match(res.headers.get("content-type") ?? "", /^application\/vnd\.apple\.mpegurl\b/i);
  assert.match(res.headers.get("cache-control") ?? "", /\bno-store\b/, "a playlist contains signed addresses, so nobody may keep it");
  assert.doesNotMatch(res.headers.get("cache-control") ?? "", /\bpublic\b/);
  const lines = res.bytes.toString("utf8").split(/\r?\n/).filter(Boolean);
  assert.equal(lines[0], "#EXTM3U");
  return lines;
}
export function parseMaster(lines: string[], base: string): Rendition[] {
  return lines.flatMap((line, i) => {
    if (!line.startsWith("#EXT-X-STREAM-INF:")) return [];
    const [, width, height] = /RESOLUTION=(\d+)x(\d+)/.exec(line) ?? [];
    const bandwidth = /(?:^|[:,])BANDWIDTH=(\d+)/.exec(line)?.[1];
    assert.ok(width && height && bandwidth, `an entry needs BANDWIDTH and RESOLUTION: ${line}`);
    return [{ url: new URL(lines[i + 1]!, base).href, bandwidth: Number(bandwidth), width: Number(width), height: Number(height) }];
  });
}
export function parseMedia(lines: string[], base: string): MediaPlaylist {
  const tag = (name: string) => lines.find((l) => l.startsWith(`#${name}:`))?.slice(name.length + 2);
  const init = /URI="([^"]+)"/.exec(tag("EXT-X-MAP") ?? "")?.[1];
  const segments: MediaPlaylist["segments"] = [];
  let seconds = 0;
  for (const line of lines) {
    if (line.startsWith("#EXTINF:")) seconds = Number.parseFloat(line.slice(8));
    else if (!line.startsWith("#")) segments.push({ url: new URL(line, base).href, seconds });
  }
  return { vod: tag("EXT-X-PLAYLIST-TYPE") === "VOD", ended: lines.includes("#EXT-X-ENDLIST"), target: Number(tag("EXT-X-TARGETDURATION")), init: init ? new URL(init, base).href : null, segments };
}
export const readMaster = async (url: string) => parseMaster(await playlist(url), url);
export const readMedia = async (url: string) => parseMedia(await playlist(url), url);
/** The address of the first segment of the smallest rendition. */
export async function firstSegment(p: Playback): Promise<string> { return (await readMedia((await readMaster(p.manifest_url))[0]!.url)).segments[0]!.url; }

// ---------- operators and RabbitMQ ----------

const OPERATOR_KEY = env("OPERATOR_KEY", "only-for-acceptance-tests");
export const operator = {
  get: <T = any>(path: string) => api.get<T>(`/operations${path}`, { apiKey: OPERATOR_KEY }),
  post: <T = any>(path: string) => api.post<T>(`/operations${path}`, { apiKey: OPERATOR_KEY }),
  delete: (path: string) => api.delete(`/operations${path}`, { apiKey: OPERATOR_KEY }),
};
export const deadLettersOf = async (videoId: string): Promise<DeadLetter[]> => ok(await operator.get<{ data: DeadLetter[] }>(`/dead-letters?video_id=${encodeURIComponent(videoId)}&limit=100`)).data;

const RABBITMQ_API = env("RABBITMQ_API_URL", "http://localhost:15672").replace(/\/+$/, "");
/** Puts a message into RabbitMQ with its management API, as if a worker or the API had sent it. */
export async function publish(routing_key: string, message: unknown): Promise<string> {
  const payload = typeof message === "string" ? message : JSON.stringify(message);
  const login = Buffer.from(`${env("RABBITMQ_API_USER", "guest")}:${env("RABBITMQ_API_PASSWORD", "guest")}`).toString("base64");
  let res: ApiResponse;
  try {
    res = await api.post(`${RABBITMQ_API}/api/exchanges/%2F/learnloop.video/publish`, {
      headers: { authorization: `Basic ${login}` }, json: { properties: { delivery_mode: 2, content_type: "application/json" }, routing_key, payload, payload_encoding: "string" },
    });
  } catch (e) { throw new Error(`Cannot reach the management API of RabbitMQ at ${RABBITMQ_API}. Set RABBITMQ_API_URL. (${(e as Error).message})`); }
  assert.equal(res.status, 200, `RabbitMQ refused the message: ${res.status} ${res.text.slice(0, 200)}. Is there an exchange learnloop.video?`);
  assert.equal(res.body.routed, true, `no queue is bound to learnloop.video with ${routing_key}. See asyncapi.yaml`);
  return payload;
}
export const stepMessage = (video_id: string, step: string, fields: object = {}) => ({ message_id: uniq("msg"), video_id, step, attempt: 1, request_id: uniq("req"), created_at: new Date().toISOString(), ...fields });
export const queueOf = (step: string) => `video.${step.startsWith("transcode") ? "transcode" : step}`;

const run = promisify(exec);
/** Runs one of the optional commands, for example WORKER_KILL_CMD. */
export const command = (name: string): string | undefined => process.env[name]?.trim() || undefined;
export async function runCommand(cmd: string): Promise<void> { await run(cmd, { timeout: 90_000 }); }

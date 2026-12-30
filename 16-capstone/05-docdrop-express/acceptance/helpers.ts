/** Creates people, folders and files, and speaks both upload protocols. Every test makes its own data. */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import http from "node:http";
import { crc32, deflateRawSync, deflateSync } from "node:zlib";
import {
  api, burst, config, env, expectStatus, metricSum, parsePrometheus, sleep, uniq, uniqEmail, waitFor,
  type ApiResponse, type RequestOptions,
} from "../../tools/acceptance-kit.ts";

export const PASSWORD = "correct horse battery";
export type Role = "viewer" | "editor" | "owner";
export interface Person { id: string; display_name: string }
export interface User { id: string; email: string; display_name: string; root_folder_id: string; created_at: string }
export interface Session { user: User; token: string; root: string }
export interface Folder { id: string; name: string; parent_id: string | null; owner: Person; role: Role; created_at: string; updated_at: string }
export interface StoredFile {
  id: string; folder_id: string; name: string; size: number; status: "processing" | "ready" | "rejected"; rejection_code: string | null;
  sha256: string | null; media_type: string | null; archive: { entries: number; unpacked_size: number } | null; has_thumbnail: boolean;
  uploaded_by: Person; created_at: string; updated_at: string;
}
export interface Upload {
  id: string; protocol: "multipart" | "tus"; status: "uploading" | "completed" | "cancelled" | "expired"; folder_id: string; name: string; size: number;
  part_size: number | null; part_count: number | null; received_bytes: number; uploaded_parts: { part_number: number; size: number }[] | null;
  file_id: string | null; created_at: string; expires_at: string;
}
export interface PartUrl { part_number: number; size: number; url: string; expires_at: string }
export interface ShareLink { id: string; file_id: string; url: string; max_uses: number | null; uses: number; created_at: string; expires_at: string; revoked_at: string | null }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const FOLDER_FIELDS = "id name parent_id owner role created_at updated_at";
export const FILE_FIELDS = "id folder_id name size status rejection_code sha256 media_type archive has_thumbnail uploaded_by created_at updated_at";
export const UPLOAD_FIELDS = "id protocol status folder_id name size part_size part_count received_bytes uploaded_parts file_id created_at expires_at";
export const LINK_FIELDS = "id file_id url max_uses uses created_at expires_at revoked_at";

export const MiB = 1024 * 1024;
/** These must have the same values as in your service. */
export const PART_BYTES = Number(env("UPLOAD_PART_BYTES", String(5 * MiB)));
export const UPLOAD_TTL = Number(env("UPLOAD_TTL_SECONDS", "20"));
export const UPLOAD_IDLE = Number(env("UPLOAD_IDLE_SECONDS", "2"));
export const URL_TTL = Number(env("DOWNLOAD_URL_TTL_SECONDS", "5"));
export const MAX_FILE = Number(env("MAX_FILE_BYTES", String(1024 * MiB)));
/** The address of a second replica, or undefined. Tests that need one skip themselves visibly. */
export const secondReplica = process.env.BASE_URL_2?.trim().replace(/\/+$/, "") || undefined;

export const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
export const pathOf = (url: string) => new URL(url).pathname;

// ---------- people and folders ----------

export async function newUser(display_name = "Dana Example"): Promise<Session> {
  const email = uniqEmail("dana");
  const user = await api.post<User>("/auth/register", { json: { email, password: PASSWORD, display_name } });
  expectStatus(user, 201);
  const res = await api.post("/auth/login", { json: { email, password: PASSWORD } });
  expectStatus(res, 200);
  return { user: user.body, token: res.body.access_token, root: user.body.root_folder_id };
}

export const tryFolder = (who: Session, parent_id: string, name = uniq("Folder")) => api.post<Folder>("/folders", { token: who.token, json: { name, parent_id } });
export async function newFolder(who: Session, parent_id = who.root, name?: string): Promise<Folder> {
  const res = await tryFolder(who, parent_id, name);
  expectStatus(res, 201);
  return res.body;
}
export const getFolder = (who: Session, id: string) => api.get<Folder>(`/folders/${id}`, { token: who.token });
export const patchFolder = (who: Session, id: string, json: object) => api.patch<Folder>(`/folders/${id}`, { token: who.token, json });
export const tryGrant = (owner: Session, folderId: string, email: string, role: string) => api.put(`/folders/${folderId}/grants`, { token: owner.token, json: { email, role } });
export async function share(owner: Session, folderId: string, person: Session, role: "viewer" | "editor"): Promise<void> {
  expectStatus(await tryGrant(owner, folderId, person.user.email, role), 200);
}

// ---------- files ----------

export const getFile = (who: Session, id: string) => api.get<StoredFile>(`/files/${id}`, { token: who.token });
export const patchFile = (who: Session, id: string, json: object) => api.patch<StoredFile>(`/files/${id}`, { token: who.token, json });
export async function listFiles(who: Session, folderId: string): Promise<StoredFile[]> {
  const res = await api.get(`/files?folder_id=${encodeURIComponent(folderId)}&limit=100`, { token: who.token });
  expectStatus(res, 200);
  return res.body.data;
}
/** Waits until the worker has looked at the file. */
export const checked = (who: Session, id: string, timeoutMs = 60_000): Promise<StoredFile> =>
  waitFor(async () => {
    const res = await getFile(who, id);
    expectStatus(res, 200);
    return res.body.status !== "processing" && res.body;
  }, { timeoutMs, intervalMs: 200, what: `file ${id} to be checked. Is the worker running?` });

export async function storage(who: Session): Promise<{ quota_bytes: number; used_bytes: number; reserved_bytes: number }> {
  const res = await api.get("/me/storage", { token: who.token });
  expectStatus(res, 200);
  return res.body;
}

// ---------- uploads in parts ----------

export const tryUpload = (who: Session, json: object, opts: RequestOptions = {}) => api.post<Upload>("/uploads", { token: who.token, json, ...opts });
export async function newUpload(who: Session, size: number, fields: object = {}): Promise<Upload> {
  const res = await tryUpload(who, { folder_id: who.root, name: uniq("file"), size, ...fields });
  expectStatus(res, 201);
  return res.body;
}
export async function getUpload(who: Session, id: string): Promise<Upload> {
  const res = await api.get<Upload>(`/uploads/${id}`, { token: who.token });
  expectStatus(res, 200);
  return res.body;
}
export const trySign = (who: Session, id: string, part_numbers: unknown[]) => api.post<{ data: PartUrl[] }>(`/uploads/${id}/part-urls`, { token: who.token, json: { part_numbers } });
export async function sign(who: Session, id: string, numbers: number[]): Promise<PartUrl[]> {
  const res = await trySign(who, id, numbers);
  expectStatus(res, 200);
  assert.deepEqual(res.body.data.map((p) => p.part_number), numbers);
  return res.body.data;
}
/** Sends bytes straight to the object storage, like a browser. Returns only the status, because the answer is not yours. */
export async function putPart(url: string, bytes: Uint8Array): Promise<number> {
  const res = await fetch(url, { method: "PUT", body: new Uint8Array(bytes), signal: AbortSignal.timeout(30_000) });
  await res.arrayBuffer();
  return res.status;
}
export const partOf = (bytes: Buffer, upload: Upload, number: number) => bytes.subarray((number - 1) * upload.part_size!, number * upload.part_size!);
export async function sendParts(who: Session, upload: Upload, bytes: Buffer, numbers: number[]): Promise<void> {
  const urls = await sign(who, upload.id, numbers);
  await Promise.all(urls.map(async (p) => assert.equal(await putPart(p.url, partOf(bytes, upload, p.part_number)), 200, `part ${p.part_number} was refused by the storage`)));
}
export const complete = (who: Session, id: string) => api.post<StoredFile>(`/uploads/${id}/complete`, { token: who.token, timeoutMs: 30_000 });

/** Uploads a file in parts, without waiting for the worker. */
export async function uploadFile(who: Session, bytes: Buffer, fields: { folder_id?: string; name?: string; sha256?: string } = {}): Promise<StoredFile> {
  const upload = await newUpload(who, bytes.length, fields);
  await sendParts(who, upload, bytes, Array.from({ length: upload.part_count! }, (_, i) => i + 1));
  const res = await complete(who, upload.id);
  expectStatus(res, 202);
  return res.body;
}
/** Uploads a file and expects that the worker accepts it. */
export async function newFile(who: Session, bytes: Buffer = randomBytes(1000), fields: { folder_id?: string; name?: string } = {}): Promise<StoredFile> {
  const file = await checked(who, (await uploadFile(who, bytes, fields)).id);
  assert.equal(file.status, "ready", `the file was rejected: ${file.rejection_code}`);
  return file;
}

// ---------- tus ----------

export const TUS = { "tus-resumable": "1.0.0" };
export const metadata = (pairs: Record<string, string>) => Object.entries(pairs).map(([k, v]) => `${k} ${Buffer.from(v).toString("base64")}`).join(",");
export const tryTus = (who: Session, size: number | string, pairs: Record<string, string> = {}, headers: Record<string, string> = {}) =>
  api.post("/tus", { token: who.token, headers: { ...TUS, "upload-length": String(size), "upload-metadata": metadata({ filename: uniq("file"), folder_id: who.root, ...pairs }), ...headers } });
export interface TusUpload { id: string; path: string }
export async function newTus(who: Session, size: number, pairs: Record<string, string> = {}): Promise<TusUpload> {
  const res = await tryTus(who, size, pairs);
  expectStatus(res, 201);
  const path = pathOf(new URL(res.headers.get("location") ?? "", config.baseUrl).href);
  assert.match(path, /^\/tus\/[^/]+$/, "Location must point to /tus/{upload_id}");
  return { path, id: path.split("/").at(-1)! };
}
export const tusHead = (who: Session, path: string, base = "") => api.head(base + path, { token: who.token, headers: TUS });
export async function offsetOf(who: Session, path: string, base = ""): Promise<number> {
  const res = await tusHead(who, path, base);
  expectStatus(res, 200);
  assert.match(res.headers.get("upload-offset") ?? "", /^\d+$/);
  return Number(res.headers.get("upload-offset"));
}
export const tusPatch = (who: Session, path: string, offset: number, bytes: Uint8Array, headers: Record<string, string> = {}, base = "") =>
  api.patch(base + path, { token: who.token, body: new Uint8Array(bytes), timeoutMs: 60_000, headers: { ...TUS, "upload-offset": String(offset), "content-type": "application/offset+octet-stream", ...headers } });

export interface OpenPatch { /** The status, or undefined if the connection broke. */ done: Promise<number | undefined>; breakOff(): void }
/** Announces all bytes but sends only the first ones, and then stands still. */
export async function startPatch(who: Session, path: string, offset: number, bytes: Buffer, sendOnly: number, base = config.baseUrl): Promise<OpenPatch> {
  let sent!: () => void;
  const written = new Promise<void>((resolve) => { sent = resolve; });
  let req!: http.ClientRequest;
  const done = new Promise<number | undefined>((resolve) => {
    req = http.request(base + path, {
      method: "PATCH",
      headers: { ...TUS, authorization: `Bearer ${who.token}`, "upload-offset": offset, "content-type": "application/offset+octet-stream", "content-length": bytes.length },
    }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on("error", () => resolve(undefined));
    req.on("close", () => { resolve(undefined); sent(); });
    req.write(bytes.subarray(0, sendOnly), () => sent());
  });
  await written;
  return { done, breakOff: () => { req.destroy(); } };
}
/** After a break, the service may need a moment to notice it and to save the rest. */
export const settledOffset = async (who: Session, path: string): Promise<number> => {
  let last = -1;
  return waitFor(async () => { const now = await offsetOf(who, path); const same = now === last && now > 0; last = now; return same && now; }, { timeoutMs: (UPLOAD_IDLE + 10) * 1000, intervalMs: 500, what: "the offset to stand still" });
};
/** Sends from the current offset to the end. Waits while the request before still holds the lock. */
export async function finishTus(who: Session, path: string, bytes: Buffer, base = ""): Promise<void> {
  await waitFor(async () => {
    const offset = await offsetOf(who, path, base);
    const res = await tusPatch(who, path, offset, bytes.subarray(offset), {}, base);
    expectStatus(res, 204, 409, 423);
    return res.status === 204;
  }, { timeoutMs: (UPLOAD_IDLE + 30) * 1000, intervalMs: 300, what: "the upload to continue" });
}
export async function fileOfTus(who: Session, upload: TusUpload): Promise<StoredFile> {
  const { status, file_id } = await getUpload(who, upload.id);
  assert.equal(status, "completed");
  assert.ok(file_id, "a completed upload needs file_id");
  return checked(who, file_id);
}

/** Sends random bytes of any size without holding them in memory, and returns their SHA-256. */
export async function sendLarge(who: Session, upload: TusUpload, size: number): Promise<string> {
  const hash = createHash("sha256");
  const block = randomBytes(MiB);
  const status = await new Promise<number | undefined>((resolve, reject) => {
    const req = http.request(config.baseUrl + upload.path, {
      method: "PATCH",
      headers: { ...TUS, authorization: `Bearer ${who.token}`, "upload-offset": 0, "content-type": "application/offset+octet-stream", "content-length": size },
    }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on("error", reject);
    let left = size;
    const next = () => {
      while (left > 0) {
        block.writeDoubleLE(left, 0); // no two blocks are the same
        const chunk = Buffer.from(block.subarray(0, Math.min(MiB, left)));
        hash.update(chunk);
        left -= chunk.length;
        if (!req.write(chunk)) return void req.once("drain", next);
      }
      req.end();
    };
    next();
  });
  assert.equal(status, 204);
  return hash.digest("hex");
}

/** The highest resident memory of the API in bytes while `work` runs. */
export async function peakMemory<T>(work: () => Promise<T>): Promise<{ result: T; peak: number }> {
  let running = true;
  let peak = 0;
  const watch = (async () => {
    while (running) {
      peak = Math.max(peak, metricSum(parsePrometheus((await api.get(config.metricsUrl)).text), "process_resident_memory_bytes"));
      await sleep(250);
    }
  })();
  try {
    return { result: await work(), peak };
  } finally {
    running = false;
    await watch;
  }
}

// ---------- downloads and links ----------

export const tryDownloadUrl = (who: Session, id: string) => api.post<{ url: string; expires_at: string }>(`/files/${id}/download-url`, { token: who.token });
export async function downloadUrl(who: Session, id: string): Promise<string> {
  const res = await tryDownloadUrl(who, id);
  expectStatus(res, 200);
  return res.body.url;
}
export interface Download { status: number; headers: Headers; bytes: Buffer }
export async function download(url: string, headers: Record<string, string> = {}, method = "GET"): Promise<Download> {
  const res = await fetch(url, { method, headers, redirect: "manual", signal: AbortSignal.timeout(30_000) });
  return { status: res.status, headers: res.headers, bytes: Buffer.from(await res.arrayBuffer()) };
}
export const tryLink = (who: Session, fileId: string, json: object = {}) => api.post<ShareLink>(`/files/${fileId}/share-links`, { token: who.token, json });
export async function newLink(who: Session, fileId: string, json: object = {}): Promise<ShareLink & { path: string }> {
  const res = await tryLink(who, fileId, json);
  expectStatus(res, 201);
  const path = pathOf(res.body.url);
  assert.match(path, /^\/s\/[^/]+$/);
  return { ...res.body, path };
}
export const redeem = (path: string) => api.post(path);

/** Reads the file name as a browser does: filename* wins. */
export function nameFrom(disposition: string | null): string {
  assert.match(disposition ?? "", /^attachment\b/i, "files must be sent as attachment");
  const extended = disposition!.match(/filename\*=UTF-8''([^;]+)/i);
  if (extended) return decodeURIComponent(extended[1]!);
  const plain = disposition!.match(/filename=(?:"((?:[^"\\]|\\.)*)"|([^;]+))/i);
  assert.ok(plain, `no file name in ${disposition}`);
  return plain[1]?.replace(/\\(.)/g, "$1") ?? plain[2]!.trim();
}

// ---------- pictures and archives ----------

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
function rawPng(width: number, height: number, bits: number, colour: number, rows: Buffer): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bits;
  header[9] = colour;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
/** A valid picture in one random colour. */
export function png(width: number, height: number): Buffer {
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, randomBytes(3))]);
  return rawPng(width, height, 8, 2, Buffer.concat(Array<Buffer>(height).fill(row)));
}
/** 10,000 × 10,000 pixels, one bit each: complete and valid, and only a few kilobytes. */
export const hundredMegapixels = () => rawPng(10_000, 10_000, 1, 0, Buffer.alloc((1 + 1250) * 10_000));

/** Width and height of a WebP picture. */
export function webpSize(b: Buffer): { width: number; height: number } {
  assert.ok(b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP", "the thumbnail is not a WebP picture");
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  const bits = b.readUInt32LE(21);
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
}

/** Builds a ZIP archive. `claim` writes a wrong unpacked size into it. */
export function zip(entries: { name: string; data: Buffer; claim?: number }[]): Buffer {
  const files: Buffer[] = [];
  const directory: Buffer[] = [];
  let at = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const packed = deflateRawSync(e.data, { level: 9 });
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version
    local.writeUInt16LE(0x800, 6); // names are UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0x21, 12); // 1 January 1980
    local.writeUInt32LE(crc32(e.data), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(e.claim ?? e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 30);
    central.writeUInt32LE(at, 42);
    files.push(local, name, packed);
    directory.push(central, name);
    at += local.length + name.length + packed.length;
  }
  const list = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...files, list, end]);
}

// ---------- many requests at once ----------

/** Runs n requests together and returns their answers. A broken connection fails the test. */
export async function together<T>(n: number, fn: (i: number) => Promise<ApiResponse<T>>): Promise<ApiResponse<T>[]> {
  return (await burst(n, fn)).map((r) => { if (r.status === "rejected") throw r.reason; return r.value; });
}
export const statuses = (answers: ApiResponse[]) => {
  const counts: Record<string, number> = {};
  for (const a of answers) counts[a.status] = (counts[a.status] ?? 0) + 1;
  return counts;
};

/** Builds accounts, recipes and test pictures. Every test makes its own, so files run in parallel. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import http from "node:http";
import { crc32, deflateSync } from "node:zlib";
import { api, config, expectStatus, uniq, uniqEmail, waitFor, type ApiResponse, type RequestOptions } from "../../tools/acceptance-kit.ts";

export const PASSWORD = "correct horse battery";

export interface User { id: string; email: string; display_name: string; created_at: string }
export interface Session { user: User; token: string }
export interface Ingredient { name: string; quantity: number | null; unit: string | null }
export interface Variant { size: "thumb" | "large"; format: "webp" | "jpeg"; width: number; height: number; url: string }
export interface Image {
  id: string; recipe_id: string; status: "processing" | "ready" | "failed"; failure_code: string | null; original_name: string;
  width: number | null; height: number | null; variants: Variant[]; created_at: string;
}
export interface Recipe {
  id: string; author: { id: string; display_name: string }; title: string; description: string | null; servings: number; total_minutes: number | null;
  tags: string[]; ingredients: Ingredient[]; steps: string[]; visibility: "public" | "private"; source_url: string | null;
  images: { id: string; width: number; height: number; variants: Variant[] }[]; created_at: string; updated_at: string;
}
export interface Summary { id: string; title: string; tags: string[]; thumbnail_url: string | null; created_at: string; updated_at: string }

/** Compares the exact set of fields: a missing field breaks clients, and an extra one may leak data. */
export function expectFields(value: unknown, fields: string): void {
  assert.deepEqual(Object.keys(value as object).sort(), fields.split(" ").sort());
}
export const RECIPE_FIELDS = "id author title description servings total_minutes tags ingredients steps visibility source_url images created_at updated_at";
export const SUMMARY_FIELDS = "id author title servings total_minutes tags visibility thumbnail_url created_at updated_at";
export const IMAGE_FIELDS = "id recipe_id status failure_code original_name width height variants created_at";

// ---------- accounts and recipes ----------

export async function newCook(): Promise<Session> {
  const email = uniqEmail("cook");
  const user = await api.post<User>("/auth/register", { json: { email, password: PASSWORD, display_name: "Casey Cook" } });
  expectStatus(user, 201);
  const res = await api.post("/auth/login", { json: { email, password: PASSWORD } });
  expectStatus(res, 200);
  return { user: user.body, token: res.body.access_token };
}

export const recipeInput = (fields: object = {}) => ({
  title: uniq("Soup"), servings: 2, visibility: "public",
  ingredients: [{ name: "water", quantity: 500, unit: "ml" }], steps: ["Boil the water."], ...fields,
});

export interface Saved { recipe: Recipe; etag: string }
export const etagOf = (res: ApiResponse): string => {
  const etag = res.headers.get("etag");
  assert.match(etag ?? "", /^"[^"]+"$/, `expected a strong ETag in quotes, got ${etag}`);
  return etag!;
};
const saved = (res: ApiResponse<Recipe>): Saved => ({ recipe: res.body, etag: etagOf(res) });

export async function newRecipe(who: Session, fields: object = {}): Promise<Saved> {
  const res = await api.post<Recipe>("/recipes", { token: who.token, json: recipeInput(fields) });
  expectStatus(res, 201);
  return saved(res);
}

export const patch = (who: Session | undefined, id: string, etag: string | undefined, changes: object, opts: RequestOptions = {}) =>
  api.patch<Recipe>(`/recipes/${id}`, {
    token: who?.token, json: changes, ...opts,
    headers: { "content-type": "application/merge-patch+json", ...(etag === undefined ? {} : { "if-match": etag }), ...opts.headers },
  });

export async function change(who: Session, id: string, etag: string, changes: object): Promise<Saved> {
  const res = await patch(who, id, etag, changes);
  expectStatus(res, 200);
  return saved(res);
}

export const search = (q: string, more = "") => api.get(`/search?q=${encodeURIComponent(q)}${more}`);

/** A word that exists nowhere else, so that other tests and seed data cannot match it. No s, e, d, y: they look like word endings. */
export const uniqWord = (length = 10) => Array.from(randomBytes(length), (b) => "bcfghjklmpqrtvwxz"[b % 17]).join("");
export const uniqTag = () => uniq("t");

// ---------- pictures ----------

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A PNG whose header and pixel data are given separately, so that they may contradict each other. */
export function rawPng(width: number, height: number, pixels: Buffer, { bits = 8, colour = 2 } = {}): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bits;
  header[9] = colour;
  return Buffer.concat([PNG_SIGNATURE, chunk("IHDR", header), chunk("IDAT", pixels), chunk("IEND", Buffer.alloc(0))]);
}

/** A valid picture in one random colour, so that two calls never give the same file. */
export function png(width: number, height: number): Buffer {
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, randomBytes(3))]);
  return rawPng(width, height, deflateSync(Buffer.concat(Array<Buffer>(height).fill(row))));
}

/** 10,000 × 10,000 pixels, one bit each: complete and valid, and only a few kilobytes. */
export const hundredMegapixels = () => rawPng(10_000, 10_000, deflateSync(Buffer.alloc((1 + 1250) * 10_000)), { bits: 1, colour: 0 });

/** 40 × 20 pixels, the left half red and the right half blue. */
const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAgAAAQABAAD/2wBDAAgoKC8oLzc3Nzc3N0E8QUNDQ0FBQUFDQ0NISEhVVVVISEhDQ0hIUFBVVVxfXFdXVVdfX2RkZHh4c3OMjJGsrM//xABXAAEBAQAAAAAAAAAAAAAAAAAABQYBAQEBAAAAAAAAAAAAAAAAAAYIBxABAQEAAAAAAAAAAAAAAAAAAANBEQABBQEBAAAAAAAAAAAAAAAAAQQCM4Gysf/AABEIABQAKAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AMWAJm/kimI6xTEdQDSiG9KYg5ulniAArDRrwEqFKEimI6xTEdQDSiG9KYg5ulniAArDR//Z",
  "base64",
);
export const GPS_MARKER = "KITCHEN-OF-CASEY";

/** The JPEG above as a phone saves it: lying on its side ("turn by 90°"), with a position and a description. */
export function phoneJpeg(): Buffer {
  const text = Buffer.from(`${GPS_MARKER}\0`, "latin1");
  const ifd0 = 8;
  const textAt = ifd0 + 2 + 3 * 12 + 4;
  const gpsAt = textAt + text.length + (text.length % 2);
  const latAt = gpsAt + 2 + 2 * 12 + 4;
  const tiff = Buffer.alloc(latAt + 24);
  tiff.write("II*\0", 0, "latin1");
  tiff.writeUInt32LE(ifd0, 4);
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.writeUInt16LE(tag, at);
    tiff.writeUInt16LE(type, at + 2);
    tiff.writeUInt32LE(count, at + 4);
    tiff.writeUInt32LE(value, at + 8);
  };
  tiff.writeUInt16LE(3, ifd0);
  entry(ifd0 + 2, 0x010e, 2, text.length, textAt); // ImageDescription
  entry(ifd0 + 14, 0x0112, 3, 1, 6); // Orientation: turn by 90° clockwise
  entry(ifd0 + 26, 0x8825, 4, 1, gpsAt); // GPS
  text.copy(tiff, textAt);
  tiff.writeUInt16LE(2, gpsAt);
  entry(gpsAt + 2, 1, 2, 2, 0x4e); // latitude: "N"
  entry(gpsAt + 14, 2, 5, 3, latAt);
  [52, 1, 31, 1, 12, 1].forEach((n, i) => tiff.writeUInt32LE(n, latAt + i * 4));
  const exif = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const marker = Buffer.from([0xff, 0xe1, 0, 0]);
  marker.writeUInt16BE(exif.length + 2, 2);
  return Buffer.concat([JPEG.subarray(0, 2), marker, exif, JPEG.subarray(2)]);
}

/** Reads type and size from the first bytes of a JPEG or WebP. */
export function pictureSize(b: Buffer): { format: "jpeg" | "webp"; width: number; height: number } {
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8X") return { format: "webp", width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    if (kind === "VP8 ") return { format: "webp", width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    const bits = b.readUInt32LE(21);
    return { format: "webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  assert.ok(b[0] === 0xff && b[1] === 0xd8, "the file is neither a JPEG nor a WebP");
  for (let at = 2; at < b.length; at += 2 + b.readUInt16BE(at + 2)) {
    const marker = b[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { format: "jpeg", width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
  }
  throw new Error("JPEG without a size");
}

// ---------- uploads ----------

export function upload(who: Session | undefined, recipeId: string, bytes: Buffer, { name = "photo.png", type = "image/png", field = "file" } = {}) {
  const form = new FormData();
  form.append(field, new Blob([new Uint8Array(bytes)], { type }), name);
  return api.post<Image>(`/recipes/${recipeId}/images`, { token: who?.token, body: form });
}

/** Sends the file without Content-Length, so the service must count while it reads. Returns undefined if the connection broke. */
export function uploadChunked(who: Session, recipeId: string, bytes: Buffer): Promise<number | undefined> {
  const boundary = uniq("boundary");
  return new Promise((resolve) => {
    const req = http.request(`${config.baseUrl}/recipes/${recipeId}/images`, {
      method: "POST",
      headers: { authorization: `Bearer ${who.token}`, "content-type": `multipart/form-data; boundary=${boundary}`, "transfer-encoding": "chunked" },
      timeout: config.timeoutMs,
    }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(undefined));
    req.write(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="photo.png"\r\nContent-Type: image/png\r\n\r\n`);
    for (let at = 0; at < bytes.length; at += 65_536) req.write(bytes.subarray(at, at + 65_536));
    req.end(`\r\n--${boundary}--\r\n`);
  });
}

export async function finished(who: Session, image: Image): Promise<Image> {
  return waitFor(async () => {
    const res = await api.get<Image>(`/recipes/${image.recipe_id}/images/${image.id}`, { token: who.token });
    expectStatus(res, 200);
    return res.body.status === "processing" ? false : res.body;
  }, { timeoutMs: 30_000, intervalMs: 200, what: `image ${image.id} to be processed. Is the worker running?` });
}

export async function readyImage(who: Session, recipeId: string, bytes: Buffer): Promise<Image> {
  const res = await upload(who, recipeId, bytes);
  expectStatus(res, 202);
  const image = await finished(who, res.body);
  assert.equal(image.status, "ready", `processing failed: ${image.failure_code}`);
  return image;
}

export async function download(url: string): Promise<{ status: number; headers: Headers; bytes: Buffer }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(config.timeoutMs) });
  return { status: res.status, headers: res.headers, bytes: Buffer.from(await res.arrayBuffer()) };
}

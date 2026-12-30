/** Milestone M3: uploads that continue after a break, with tus 1.0.0 through your API. The tests marked M8 need clean restarts. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, config, expectInvalid, expectProblem, expectStatus, requireService } from "../../tools/acceptance-kit.ts";
import {
  checked, fileOfTus, finishTus, getUpload, listFiles, MAX_FILE, MiB, newTus, newUser, offsetOf, PART_BYTES, peakMemory, secondReplica, sendLarge, settledOffset, sha256,
  startPatch, together, tryTus, TUS, tusHead, tusPatch, UPLOAD_IDLE, type Session,
} from "./helpers.ts";

const run = promisify(exec);
before(() => requireService());

async function expectContent(who: Session, upload: { id: string; path: string }, bytes: Buffer): Promise<void> {
  const file = await fileOfTus(who, upload);
  assert.deepEqual([file.status, file.size, file.sha256], ["ready", bytes.length, sha256(bytes)]);
}

describe("the protocol", () => {
  it("M3: says what it can do, to everybody", async () => {
    const res = await api.options("/tus");
    expectStatus(res, 200, 204);
    assert.equal(res.headers.get("tus-version"), "1.0.0");
    assert.equal(res.headers.get("tus-max-size"), String(MAX_FILE));
    assert.deepEqual(res.headers.get("tus-extension")?.split(",").sort(), ["creation", "expiration", "termination"]);
  });

  it("M3: lets the web app of the configured origin in, and no other", async () => {
    const origin = process.env.CORS_ORIGIN ?? "http://localhost:5173";
    const ask = (from: string) => api.options("/tus", { headers: { origin: from, "access-control-request-method": "PATCH", "access-control-request-headers": "authorization,tus-resumable,upload-offset,content-type" } });
    const res = await ask(origin);
    expectStatus(res, 200, 204);
    assert.equal(res.headers.get("access-control-allow-origin"), origin);
    assert.match(res.headers.get("access-control-allow-methods") ?? "", /PATCH/);
    for (const h of ["authorization", "tus-resumable", "upload-offset", "content-type"]) assert.ok(res.headers.get("access-control-allow-headers")?.toLowerCase().includes(h), `${h} is not allowed`);
    assert.equal((await ask("https://evil.example")).headers.get("access-control-allow-origin"), null);

    const dana = await newUser();
    const created = await tryTus(dana, 10, {}, { origin });
    const exposed = created.headers.get("access-control-expose-headers")?.toLowerCase() ?? "";
    for (const h of ["location", "upload-offset", "tus-resumable"]) assert.ok(exposed.includes(h), `the browser cannot read ${h}. Expose it.`);
  });

  it("M3: creates, asks and sends in two steps", async () => {
    const dana = await newUser();
    const bytes = randomBytes(3000);
    const upload = await newTus(dana, bytes.length, { sha256: sha256(bytes) });
    const start = await tusHead(dana, upload.path);
    expectStatus(start, 200);
    assert.deepEqual(["upload-offset", "upload-length", "tus-resumable", "cache-control"].map((h) => start.headers.get(h)), ["0", "3000", "1.0.0", "no-store"]);
    assert.ok(Date.parse(start.headers.get("upload-expires") ?? "") > Date.now(), "Upload-Expires must be an HTTP date in the future");

    const first = await tusPatch(dana, upload.path, 0, bytes.subarray(0, 1000));
    expectStatus(first, 204);
    assert.equal(first.headers.get("upload-offset"), "1000");
    assert.deepEqual(await getUpload(dana, upload.id).then((u) => [u.protocol, u.status, u.received_bytes, u.part_size, u.uploaded_parts]), ["tus", "uploading", 1000, null, null]);
    expectStatus(await tusPatch(dana, upload.path, 1000, bytes.subarray(1000)), 204);
    await expectContent(dana, upload, bytes);
  });

  it("M3: refuses a wrong version, a wrong type, a wrong offset and too many bytes, and changes nothing", async () => {
    const dana = await newUser();
    const upload = await newTus(dana, 1000);
    expectStatus(await tusPatch(dana, upload.path, 0, randomBytes(400)), 204);
    const old = await tusPatch(dana, upload.path, 400, randomBytes(10), { "tus-resumable": "0.2.2" });
    expectProblem(old, 412, "unsupported_tus_version");
    assert.equal(old.headers.get("tus-version"), "1.0.0");
    expectProblem(await tusPatch(dana, upload.path, 400, randomBytes(10), { "content-type": "application/octet-stream" }), 415, "unsupported_media_type");
    for (const offset of [0, 399, 401]) expectProblem(await tusPatch(dana, upload.path, offset, randomBytes(10)), 409, "offset_mismatch");
    expectProblem(await tusPatch(dana, upload.path, 400, randomBytes(601)), 413, "upload_too_long");
    assert.equal(await offsetOf(dana, upload.path), 400);
  });

  it("M3: checks length and metadata", async () => {
    const dana = await newUser();
    expectInvalid(await tryTus(dana, "many"), "Upload-Length");
    expectInvalid(await tryTus(dana, 0), "Upload-Length");
    expectInvalid(await tryTus(dana, 10, {}, { "upload-metadata": "filename !!!" }), "Upload-Metadata.filename", "Upload-Metadata.folder_id");
    expectInvalid(await tryTus(dana, 10, { filename: "a\nb" }), "Upload-Metadata.filename");
    expectProblem(await tryTus(dana, MAX_FILE + 1), 413, "file_too_large");
    expectProblem(await api.post("/tus", { token: dana.token }), 412, "unsupported_tus_version");
  });

  it("M3: belongs to one person, and can be cancelled", async () => {
    const [dana, eve] = await Promise.all([newUser(), newUser()]);
    const upload = await newTus(dana, 1000);
    expectStatus(await tusHead(eve, upload.path), 404);
    expectProblem(await tusPatch(eve, upload.path, 0, randomBytes(10)), 404, "not_found");
    expectProblem(await tryTus(eve, 10, { folder_id: dana.root }), 404, "not_found");
    expectStatus(await api.delete(upload.path, { token: dana.token, headers: TUS }), 204);
    expectStatus(await tusHead(dana, upload.path), 410);
    expectProblem(await tusPatch(dana, upload.path, 0, randomBytes(10)), 410, "upload_cancelled");
  });
});

describe("bad connections", () => {
  it("M3: keeps what arrived, and loses at most one part", async () => {
    const dana = await newUser();
    const bytes = randomBytes(12 * MiB);
    const upload = await newTus(dana, bytes.length);
    const patch = await startPatch(dana, upload.path, 0, bytes, 8 * MiB);
    patch.breakOff();
    const offset = await settledOffset(dana, upload.path);
    assert.ok(offset <= 8 * MiB, `${offset} bytes are more than were sent`);
    assert.ok(offset >= 8 * MiB - PART_BYTES, `only ${offset} of ${8 * MiB} bytes were kept`);
    await finishTus(dana, upload.path, bytes);
    await expectContent(dana, upload, bytes);
  });

  it("M3: survives many breaks at any place", async () => {
    const dana = await newUser();
    const bytes = randomBytes(12 * MiB);
    const upload = await newTus(dana, bytes.length);
    for (const target of [100, 3 * MiB + 1, 6 * MiB, 11 * MiB - 7]) {
      const from = await offsetOf(dana, upload.path);
      const patch = await startPatch(dana, upload.path, from, bytes.subarray(from), Math.max(1, target - from));
      patch.breakOff();
      await settledOffset(dana, upload.path).catch(() => undefined); // nothing stored yet is fine, too
    }
    await finishTus(dana, upload.path, bytes);
    await expectContent(dana, upload, bytes);
  });

  it("M3: accepts pieces that are much smaller than a part of the storage", async () => {
    const dana = await newUser();
    const bytes = randomBytes(PART_BYTES + 500_000);
    const upload = await newTus(dana, bytes.length);
    const step = Math.ceil(bytes.length / 23);
    for (let at = 0; at < bytes.length; at += step) expectStatus(await tusPatch(dana, upload.path, at, bytes.subarray(at, at + step)), 204);
    await expectContent(dana, upload, bytes);
  });

  it("M3: lets only one request write", async () => {
    const dana = await newUser();
    const upload = await newTus(dana, 1000);
    const bytes = randomBytes(1000);
    const answers = await together(5, () => tusPatch(dana, upload.path, 0, bytes));
    assert.equal(answers.filter((a) => a.status === 204).length, 1, `got ${answers.map((a) => a.status)}`);
    for (const a of answers) if (a.status !== 204) expectProblem(a, a.status === 423 ? 423 : 409, a.status === 423 ? "upload_locked" : "offset_mismatch");
    await expectContent(dana, upload, bytes);
    assert.equal((await listFiles(dana, dana.root)).length, 1);
  });

  it("M3: gives up a silent connection, so that the client can come back", async () => {
    const dana = await newUser();
    const bytes = randomBytes(1000);
    const upload = await newTus(dana, bytes.length);
    const silent = await startPatch(dana, upload.path, 0, bytes, 300);
    expectStatus(await tusPatch(dana, upload.path, 0, bytes), 409, 423); // 423, or 409 if the 300 bytes already count
    const ended = await Promise.race([silent.done.then(() => true), new Promise<false>((r) => { setTimeout(r, (UPLOAD_IDLE + 5) * 1000, false).unref(); })]);
    silent.breakOff();
    assert.ok(ended, `the service still waits after ${UPLOAD_IDLE + 5} s`);
    await finishTus(dana, upload.path, bytes);
    await expectContent(dana, upload, bytes);
  });

  it("M3: continues on another instance", async (t) => {
    if (!secondReplica) return t.skip("BASE_URL_2 is not set");
    const dana = await newUser();
    const bytes = randomBytes(12 * MiB);
    const upload = await newTus(dana, bytes.length);
    const patch = await startPatch(dana, upload.path, 0, bytes, 7 * MiB);
    expectStatus(await tusPatch(dana, upload.path, 0, bytes.subarray(0, 1000), {}, secondReplica), 409, 423);
    patch.breakOff();
    await finishTus(dana, upload.path, bytes, secondReplica);
    await expectContent(dana, upload, bytes);
  });

  it("M8: continues after a restart of the API", async (t) => {
    const cmd = process.env.API_RESTART_CMD;
    if (!cmd) return t.skip("API_RESTART_CMD is not set");
    const dana = await newUser();
    const bytes = randomBytes(12 * MiB);
    const upload = await newTus(dana, bytes.length);
    const patch = await startPatch(dana, upload.path, 0, bytes, 8 * MiB);
    await run(cmd, { timeout: 60_000 });
    patch.breakOff();
    await requireService();
    assert.ok((await settledOffset(dana, upload.path)) >= 8 * MiB - PART_BYTES, "a planned restart must not throw away what arrived");
    await finishTus(dana, upload.path, bytes);
    await expectContent(dana, upload, bytes);
  });
});

describe("large files", () => {
  it("M3: streams 1 GiB with less than 256 MB of memory", { timeout: 600_000 }, async (t) => {
    if (process.env.LARGE !== "true") return t.skip("LARGE is not true");
    const dana = await newUser();
    const upload = await newTus(dana, 1024 * MiB);
    const { result: hash, peak } = await peakMemory(() => sendLarge(dana, upload, 1024 * MiB));
    assert.ok(peak < 256_000_000, `${config.metricsUrl} reported ${Math.round(peak / 1e6)} MB`);
    const { file_id } = await getUpload(dana, upload.id);
    assert.equal((await checked(dana, file_id!, 300_000)).sha256, hash);
  });
});

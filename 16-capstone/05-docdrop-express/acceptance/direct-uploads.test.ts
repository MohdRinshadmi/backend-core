/** Milestone M2: uploads in parts. The bytes go from the test straight to the object storage. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  checked, complete, expectFields, FILE_FIELDS, getUpload, listFiles, MAX_FILE, MiB, newFolder, newUpload, newUser, partOf, putPart, sendParts, sha256, sign, together,
  tryTus, trySign, tryUpload, UPLOAD_FIELDS, uploadFile,
} from "./helpers.ts";

before(() => requireService());

describe("uploads in parts", () => {
  it("M2: takes the parts in any order and gives back the same content", async () => {
    const dana = await newUser();
    const folder = await newFolder(dana);
    const bytes = randomBytes(12 * MiB);
    const upload = await newUpload(dana, bytes.length, { folder_id: folder.id, name: "film.bin", sha256: sha256(bytes) });
    expectFields(upload, UPLOAD_FIELDS);
    assert.deepEqual([upload.protocol, upload.status, upload.received_bytes, upload.uploaded_parts, upload.file_id], ["multipart", "uploading", 0, [], null]);
    assert.ok(upload.part_size! >= 5 * MiB, "S3 does not accept parts under 5 MiB, except the last one");
    assert.equal(upload.part_count, Math.ceil(bytes.length / upload.part_size!));

    await sendParts(dana, upload, bytes, [3, 1, 2].filter((n) => n <= upload.part_count!));
    const res = await complete(dana, upload.id);
    expectStatus(res, 202);
    expectFields(res.body, FILE_FIELDS);
    assert.equal(new URL(res.headers.get("location") ?? "", "http://x").pathname, `/files/${res.body.id}`);
    const file = await checked(dana, res.body.id);
    assert.deepEqual([file.status, file.name, file.folder_id, file.size, file.sha256], ["ready", "film.bin", folder.id, bytes.length, sha256(bytes)]);
    assert.deepEqual(file.uploaded_by, { id: dana.user.id, display_name: dana.user.display_name });
  });

  it("M2: shows after a page reload which parts are there", async () => {
    const dana = await newUser();
    const bytes = randomBytes(12 * MiB);
    const upload = await newUpload(dana, bytes.length);
    await sendParts(dana, upload, bytes, [1, 3]);
    const now = await getUpload(dana, upload.id);
    const sizes = [1, 3].map((n) => ({ part_number: n, size: partOf(bytes, upload, n).length }));
    assert.deepEqual(now.uploaded_parts, sizes);
    assert.equal(now.received_bytes, sizes.reduce((sum, p) => sum + p.size, 0));

    expectProblem(await complete(dana, upload.id), 409, "upload_incomplete");
    await sendParts(dana, upload, bytes, [2]);
    expectStatus(await complete(dana, upload.id), 202);
  });

  it("M2: makes one file, no matter how often the client says that it is finished", async () => {
    const dana = await newUser();
    const upload = await newUpload(dana, 1000);
    await sendParts(dana, upload, randomBytes(1000), [1]);
    const answers = await together(10, () => complete(dana, upload.id));
    answers.push(await complete(dana, upload.id));
    for (const a of answers) expectStatus(a, 202);
    assert.equal(new Set(answers.map((a) => a.body.id)).size, 1);
    assert.equal((await listFiles(dana, dana.root)).length, 1);
    const done = await getUpload(dana, upload.id);
    assert.deepEqual([done.status, done.file_id, done.uploaded_parts], ["completed", answers[0]!.body.id, null]);
  });

  it("M2: finds a file that was damaged on the way", async () => {
    const dana = await newUser();
    const file = await checked(dana, (await uploadFile(dana, randomBytes(1000), { sha256: sha256(randomBytes(10)) })).id);
    assert.deepEqual([file.status, file.rejection_code, file.sha256], ["rejected", "checksum_mismatch", null]);
  });
});

describe("addresses for parts", () => {
  it("M2: are valid for one part of one object, and do not contain the name", async () => {
    const dana = await newUser();
    const name = uniq("secret-diagnosis");
    const upload = await newUpload(dana, 12 * MiB, { name });
    const [first] = await sign(dana, upload.id, [1]);
    assert.ok(!decodeURIComponent(first!.url).includes(name), "names of users do not belong into object keys");
    const other = new URL(first!.url);
    other.searchParams.set("partNumber", "2");
    assert.equal(await putPart(other.href, randomBytes(1000)), 403);
    assert.ok(Date.parse(first!.expires_at) - Date.now() <= 3_600_000, "an address should not live longer than an hour");
  });

  it("M2: never lead to a file that is larger than announced", async () => {
    const dana = await newUser();
    const upload = await newUpload(dana, 1000);
    const [part] = await sign(dana, upload.id, [1]);
    assert.equal(part!.size, 1000);
    // Best: the storage refuses it, because the size is signed. At the latest, the service must see it.
    if ((await putPart(part!.url, randomBytes(200_000))) < 300) expectProblem(await complete(dana, upload.id), 409, "upload_incomplete");
    assert.deepEqual(await listFiles(dana, dana.root), []);
  });

  it("M2: exist only for parts of this file", async () => {
    const dana = await newUser();
    const upload = await newUpload(dana, 1000);
    expectInvalid(await trySign(dana, upload.id, [2]), "part_numbers[0]");
    expectInvalid(await trySign(dana, upload.id, []), "part_numbers");
    expectInvalid(await trySign(dana, upload.id, Array.from({ length: 101 }, (_, i) => i + 1)), "part_numbers");
  });
});

describe("rules", () => {
  it("M2: checks name, size and folder before anything is uploaded", async () => {
    const [dana, eve] = await Promise.all([newUser(), newUser()]);
    expectInvalid(await tryUpload(dana, { folder_id: dana.root, name: "a\u202Eb", size: 0, sha256: "ABC", key: "x" }), "name", "size", "sha256", "key");
    expectProblem(await tryUpload(dana, { folder_id: dana.root, name: "a", size: MAX_FILE + 1 }), 413, "file_too_large");
    expectProblem(await tryUpload(eve, { folder_id: dana.root, name: "a", size: 1 }), 404, "not_found");
    assert.equal((await newUpload(dana, 1, { name: "../../etc/passwd" })).name, ".._.._etc_passwd");
  });

  it("M2: shows an upload only to the person who started it", async () => {
    const [dana, eve] = await Promise.all([newUser(), newUser()]);
    const upload = await newUpload(dana, 1000);
    expectProblem(await api.get(`/uploads/${upload.id}`, { token: eve.token }), 404, "not_found");
    expectProblem(await trySign(eve, upload.id, [1]), 404, "not_found");
    expectProblem(await complete(eve, upload.id), 404, "not_found");
    expectProblem(await api.delete(`/uploads/${upload.id}`, { token: eve.token }), 404, "not_found");
  });

  it("M2: cancels an upload, and its addresses become useless", async () => {
    const dana = await newUser();
    const upload = await newUpload(dana, 1000);
    const [part] = await sign(dana, upload.id, [1]);
    for (let i = 0; i < 2; i++) expectStatus(await api.delete(`/uploads/${upload.id}`, { token: dana.token }), 204);
    expectProblem(await trySign(dana, upload.id, [1]), 410, "upload_cancelled");
    expectProblem(await complete(dana, upload.id), 410, "upload_cancelled");
    await waitFor(async () => (await putPart(part!.url, randomBytes(1000))) >= 400, { what: "the storage to forget the upload (AbortMultipartUpload)" });

    const done = await newUpload(dana, 10);
    await sendParts(dana, done, randomBytes(10), [1]);
    expectStatus(await complete(dana, done.id), 202);
    expectProblem(await api.delete(`/uploads/${done.id}`, { token: dana.token }), 409, "upload_completed");
  });

  it("M2: a folder with an open upload is not empty", async () => {
    const dana = await newUser();
    const folder = await newFolder(dana);
    const upload = await newUpload(dana, 1000, { folder_id: folder.id });
    expectProblem(await api.delete(`/folders/${folder.id}`, { token: dana.token }), 409, "folder_not_empty");
    expectStatus(await api.delete(`/uploads/${upload.id}`, { token: dana.token }), 204);
    expectStatus(await api.delete(`/folders/${folder.id}`, { token: dana.token }), 204);
  });

  it("M3: parts and tus are not mixed", async () => {
    const dana = await newUser();
    const res = await tryTus(dana, 1000);
    expectStatus(res, 201);
    const id = res.headers.get("location")!.split("/").at(-1)!;
    expectProblem(await trySign(dana, id, [1]), 409, "wrong_protocol");
    expectProblem(await complete(dana, id), 409, "wrong_protocol");
  });
});

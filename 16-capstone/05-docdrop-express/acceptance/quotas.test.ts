/** Milestone M4: nobody gets more space than they have, no matter how many requests come at once. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  checked, complete, expectFields, getUpload, newFile, newFolder, newTus, newUpload, newUser, sendParts, sha256, share, statuses, storage, together, tryTus,
  tryUpload, trySign, tusHead, uploadFile, UPLOAD_TTL,
} from "./helpers.ts";

before(() => requireService());

describe("reserving space", () => {
  it("M4: accepts exactly as many parallel uploads as fit, of both kinds together", async () => {
    const dana = await newUser();
    const { quota_bytes } = await storage(dana);
    const size = Math.floor(quota_bytes / 10); // ten fit, eleven do not
    const answers = await together(20, (i) => (i % 2 ? tryUpload(dana, { folder_id: dana.root, name: "big", size }) : tryTus(dana, size)));
    assert.deepEqual(statuses(answers), { 201: 10, 409: 10 });
    for (const a of answers) if (a.status === 409) expectProblem(a, 409, "quota_exceeded");
    assert.deepEqual(await storage(dana), { quota_bytes, used_bytes: 0, reserved_bytes: 10 * size });
  });

  it("M4: turns the reservation into used space, and frees it when the file is deleted", async () => {
    const dana = await newUser();
    expectFields(await storage(dana), "quota_bytes used_bytes reserved_bytes");
    const upload = await newUpload(dana, 5000);
    assert.deepEqual(await storage(dana).then((s) => [s.used_bytes, s.reserved_bytes]), [0, 5000]);
    await sendParts(dana, upload, randomBytes(5000), [1]);
    const answers = await together(5, () => complete(dana, upload.id));
    for (const a of answers) expectStatus(a, 202);
    assert.deepEqual(await storage(dana).then((s) => [s.used_bytes, s.reserved_bytes]), [5000, 0]);

    const file = await checked(dana, answers[0]!.body.id);
    const deleted = await together(5, () => api.delete(`/files/${file.id}`, { token: dana.token }));
    for (const a of deleted) expectStatus(a, 204, 404);
    assert.deepEqual(await storage(dana).then((s) => [s.used_bytes, s.reserved_bytes]), [0, 0], "the space was freed more than once, or not at all");
  });

  it("M4: frees the space of a cancelled upload once", async () => {
    const dana = await newUser();
    await newUpload(dana, 100);
    const upload = await newUpload(dana, 1000);
    for (const a of await together(10, () => api.delete(`/uploads/${upload.id}`, { token: dana.token }))) expectStatus(a, 204);
    assert.equal((await storage(dana)).reserved_bytes, 100);
  });

  it("M4: is right when finishing and cancelling happen at the same time", async () => {
    const dana = await newUser();
    for (let round = 0; round < 5; round++) {
      const before = await storage(dana);
      const upload = await newUpload(dana, 1000);
      await sendParts(dana, upload, randomBytes(1000), [1]);
      const [done, gone] = await Promise.all([complete(dana, upload.id), api.delete(`/uploads/${upload.id}`, { token: dana.token })]);
      const winner = done.status === 202 ? "completed" : "cancelled";
      if (winner === "completed") expectProblem(gone, 409, "upload_completed");
      else { expectProblem(done, 410, "upload_cancelled"); expectStatus(gone, 204); }
      assert.equal((await getUpload(dana, upload.id)).status, winner);
      const now = await storage(dana);
      assert.deepEqual([now.used_bytes - before.used_bytes, now.reserved_bytes], [winner === "completed" ? 1000 : 0, 0]);
    }
  });

  it("M4: does not count rejected files", async () => {
    const dana = await newUser();
    const file = await checked(dana, (await uploadFile(dana, randomBytes(1000), { sha256: sha256(randomBytes(1)) })).id);
    assert.equal(file.status, "rejected");
    assert.equal((await storage(dana)).used_bytes, 0);
    expectStatus(await api.delete(`/files/${file.id}`, { token: dana.token }), 204);
    assert.equal((await storage(dana)).used_bytes, 0, "deleting a rejected file must not free anything");
  });

  it("M6: counts a file for the owner of the folder, and tells the editor no numbers", async () => {
    const [owner, editor] = await Promise.all([newUser(), newUser()]);
    const folder = await newFolder(owner);
    await share(owner, folder.id, editor, "editor");
    await newFile(editor, randomBytes(700), { folder_id: folder.id });
    assert.equal((await storage(owner)).used_bytes, 700);
    assert.equal((await storage(editor)).used_bytes, 0);

    const { quota_bytes } = await storage(owner);
    const size = Math.floor(quota_bytes / 2);
    await newUpload(owner, size);
    const p = expectProblem(await tryUpload(editor, { folder_id: folder.id, name: "a", size }), 409, "quota_exceeded");
    assert.ok(!JSON.stringify(p).includes(String(quota_bytes)), "the editor learns how much space the owner has");
  });
});

describe("open uploads", () => {
  it("M4: allows 20 open uploads for each person", async () => {
    const dana = await newUser();
    const answers = await together(25, () => tryUpload(dana, { folder_id: dana.root, name: "a", size: 1 }));
    assert.deepEqual(statuses(answers), { 201: 20, 409: 5 });
    for (const a of answers) if (a.status === 409) expectProblem(a, 409, "too_many_uploads");
    assert.equal((await storage(dana)).reserved_bytes, 20);
  });

  it("M4: reserves once for repeated requests with the same key", async () => {
    const dana = await newUser();
    const idempotencyKey = uniq("key");
    const json = { folder_id: dana.root, name: "a", size: 1000 };
    const first = await tryUpload(dana, json, { idempotencyKey });
    expectStatus(first, 201);
    const again = await tryUpload(dana, json, { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, first.body);
    expectProblem(await tryUpload(dana, { ...json, size: 1 }, { idempotencyKey }), 422, "idempotency_key_reused");

    const parallel = await together(10, () => tryUpload(dana, json, { idempotencyKey: `${idempotencyKey}-2` }));
    for (const a of parallel) if (a.status !== 201) expectProblem(a, 409, "idempotency_request_in_progress");
    assert.equal(new Set(parallel.filter((a) => a.status === 201).map((a) => a.body.id)).size, 1);
    assert.equal((await storage(dana)).reserved_bytes, 2000);
  });

  it("M4: ends forgotten uploads and frees their space", { timeout: (UPLOAD_TTL + 60) * 1000 }, async () => {
    const dana = await newUser();
    const [parts, tus] = await Promise.all([newUpload(dana, 1000), newTus(dana, 2000)]);
    assert.equal((await storage(dana)).reserved_bytes, 3000);
    // Asking for the storage is not a request for an upload, so it does not make the uploads live longer.
    await waitFor(async () => (await storage(dana)).reserved_bytes === 0, { timeoutMs: (UPLOAD_TTL + 30) * 1000, intervalMs: 1000, what: "expired uploads to free their space" });
    assert.equal((await getUpload(dana, parts.id)).status, "expired");
    expectProblem(await trySign(dana, parts.id, [1]), 410, "upload_expired");
    expectProblem(await complete(dana, parts.id), 410, "upload_expired");
    expectStatus(await tusHead(dana, tus.path), 410);
  });
});

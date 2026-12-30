/** Milestone M2: gigabytes go directly to the object storage. The API only signs, asks and decides. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { burst, expectInvalid, expectProblem, expectStatus, requireService, sleep, uniq } from "../../tools/acceptance-kit.ts";
import {
  complete, expectFields, MAX_VIDEO, newCourse, newLesson, newPerson, newUpload, ok, PART_BYTES, PART_URL_TTL, partOf, putPart, sendParts, sign, STEPS, STEP_FIELDS, UPLOAD_FIELDS, UPLOAD_TTL, VIDEO_FIELDS, videoFile,
  type Lesson, type Person, type Upload, type Video,
} from "./helpers.ts";

let teacher: Person;
let lesson: Lesson;
before(async () => {
  await requireService();
  teacher = await newPerson("Tara Teacher");
  lesson = await newLesson(teacher, (await newCourse(teacher)).id);
});
const read = async (u: Upload): Promise<Upload> => ok(await teacher.get<Upload>(`/uploads/${u.id}`));
const freshLesson = () => newLesson(teacher, lesson.course_id);

describe("announcing a video", () => {
  it("M2: gives the plan for the parts", async () => {
    const u = await newUpload(teacher, lesson.id, PART_BYTES * 2 + 1);
    expectFields(u, UPLOAD_FIELDS);
    assert.deepEqual([u.status, u.part_size, u.part_count, u.uploaded_parts, u.video_id], ["uploading", PART_BYTES, 3, [], null]);
    assert.deepEqual((await sign(teacher, u.id, [3, 1])).map((p) => [p.part_number, p.size]), [[3, 1], [1, PART_BYTES]]);
    assert.equal((await newUpload(teacher, lesson.id, PART_BYTES)).part_count, 1);
  });

  it("M2: refuses what cannot work", async () => {
    const post = (json: object) => teacher.post(`/lessons/${lesson.id}/uploads`, json);
    expectProblem(await post({ file_name: "a.mp4", size: MAX_VIDEO + 1 }), 413, "video_too_large");
    expectInvalid(await post({ file_name: "", size: 0, sha256: "abc", key: "../../x" }), "file_name", "size", "sha256", "key");
    const u = await newUpload(teacher, lesson.id, 10);
    for (const part_numbers of [[], [0], [2], [1, 1]]) expectProblem(await teacher.post(`/uploads/${u.id}/part-urls`, { part_numbers }), 422, "validation_failed");
  });

  it("M2: is only for the instructor", async () => {
    const [u, stranger] = [await newUpload(teacher, lesson.id, 10), await newPerson()];
    expectProblem(await stranger.post(`/lessons/${lesson.id}/uploads`, { file_name: "a", size: 1 }), 404, "not_found");
    for (const [method, path, json] of [["GET", ""], ["DELETE", ""], ["POST", "/part-urls", { part_numbers: [1] }], ["POST", "/complete"]] as const) {
      expectProblem(await stranger.send(method, `/uploads/${u.id}${path}`, json ? { json } : {}), 404, "not_found");
    }
    assert.equal((await read(u)).status, "uploading");
  });
});

describe("sending the parts", () => {
  it("M2: goes past the API, in any order, and can be repeated", async () => {
    const bytes = videoFile("silent", PART_BYTES * 2 + 5000);
    const target = await freshLesson();
    const u = await newUpload(teacher, target.id, bytes.length);
    const [last, first] = await sign(teacher, u.id, [3, 1]);
    assert.notEqual(new URL(first!.url).origin, new URL(process.env.BASE_URL ?? "http://localhost:8080").origin, "the bytes must not go through the API");
    assert.equal(await putPart(last!.url, partOf(bytes, u, 3)), 200);
    assert.equal(await putPart(first!.url, partOf(bytes, u, 1)), 200);
    assert.equal(await putPart(first!.url, partOf(bytes, u, 1)), 200); // the answer got lost, so the browser sends it again
    assert.deepEqual((await read(u)).uploaded_parts, [{ part_number: 1, size: PART_BYTES }, { part_number: 3, size: 5000 }]);

    expectProblem(await complete(teacher, u.id), 409, "upload_incomplete");
    await sendParts(teacher, u, bytes, [2]);
    const results = await burst(10, () => complete(teacher, u.id));
    const videos = results.map((r) => { assert.equal(r.status, "fulfilled"); return ok((r as PromiseFulfilledResult<any>).value, 202) as Video; });
    assert.equal(new Set(videos.map((v) => v.id)).size, 1, "a double click made two videos");
    expectFields(videos[0], VIDEO_FIELDS);
    assert.equal(videos[0]!.lesson_id, target.id);
    assert.deepEqual(videos[0]!.steps.map((s) => s.name), STEPS);
    expectFields(videos[0]!.steps[0], STEP_FIELDS);
    const done = await read(u);
    assert.deepEqual([done.status, done.video_id, done.uploaded_parts], ["completed", videos[0]!.id, []]);
    expectProblem(await teacher.delete(`/uploads/${u.id}`), 409, "upload_completed");
    expectProblem(await teacher.post(`/uploads/${u.id}/part-urls`, { part_numbers: [1] }), 409, "upload_completed");
  });

  it("M2: is checked with the storage, and not with the client", async () => {
    const u = await newUpload(teacher, (await freshLesson()).id, 1000);
    const [part] = await sign(teacher, u.id, [1]);
    await putPart(part!.url, Buffer.alloc(999, 1)); // some set-ups refuse this already here, which is even better
    expectProblem(await complete(teacher, u.id), 409, "upload_incomplete");
    assert.equal((await read(u)).status, "uploading");
  });

  it("M2: works only with a signature that is still valid", async () => {
    const u = await newUpload(teacher, lesson.id, 1000, { file_name: `../../${uniq("secret")}.mp4` });
    const [part] = await sign(teacher, u.id, [1]);
    const url = new URL(part!.url);
    assert.ok(!decodeURIComponent(url.pathname).includes(u.file_name.split("/").at(-1)!), "the name from the user is in the key");
    assert.ok(await putPart(`${url.origin}${url.pathname}`, Buffer.alloc(1000)) >= 400, "everybody can write into the bucket");
    assert.ok((await fetch(`${url.origin}${url.pathname}`)).status >= 400, "everybody can read the bucket");
    await sleep((PART_URL_TTL + 2) * 1000);
    assert.ok(await putPart(part!.url, Buffer.alloc(1000)) >= 400, "the address still works after its end");
    await sendParts(teacher, u, Buffer.alloc(1000));
  });
});

describe("uploads that nobody finishes", () => {
  it("M2: can be cancelled, and then the storage forgets the parts", async () => {
    const u = await newUpload(teacher, lesson.id, 1000);
    const [part] = await sign(teacher, u.id, [1]);
    assert.equal(await putPart(part!.url, Buffer.alloc(1000)), 200);
    for (let i = 0; i < 2; i++) expectStatus(await teacher.delete(`/uploads/${u.id}`), 204);
    assert.equal((await read(u)).status, "cancelled");
    expectProblem(await complete(teacher, u.id), 410, "upload_cancelled");
    assert.ok(await putPart(part!.url, Buffer.alloc(1000)) >= 400, "the upload is still open in the storage");
  });

  it("M2: end by themselves", { timeout: (UPLOAD_TTL + 40) * 1000 }, async () => {
    const u = await newUpload(teacher, lesson.id, 1000);
    assert.ok(Math.abs(Date.parse(u.expires_at) - Date.parse(u.created_at) - UPLOAD_TTL * 1000) < 1500);
    await sleep((UPLOAD_TTL + 2) * 1000);
    assert.equal((await read(u)).status, "expired");
    expectProblem(await complete(teacher, u.id), 410, "upload_expired");
    expectProblem(await teacher.post(`/uploads/${u.id}/part-urls`, { part_numbers: [1] }), 410, "upload_expired");
  });
});

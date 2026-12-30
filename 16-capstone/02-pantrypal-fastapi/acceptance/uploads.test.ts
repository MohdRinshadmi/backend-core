/** Milestone M2: files from strangers. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectInvalid, expectProblem, expectStatus, requireService, statusCounts } from "../../tools/acceptance-kit.ts";
import {
  expectFields, hundredMegapixels, IMAGE_FIELDS, newCook, newRecipe, png, rawPng, upload, uploadChunked, type Image, type Session,
} from "./helpers.ts";

before(() => requireService());
const LIMIT = 10 * 1024 * 1024;

async function cookWithRecipe(fields: object = {}): Promise<{ cook: Session; id: string }> {
  const cook = await newCook();
  return { cook, id: (await newRecipe(cook, fields)).recipe.id };
}

describe("an upload", () => {
  it("is accepted at once and tells where to look", async () => {
    const { cook, id } = await cookWithRecipe();
    const res = await upload(cook, id, png(600, 400), { name: "soup.png" });
    expectStatus(res, 202);
    expectFields(res.body, IMAGE_FIELDS);
    assert.equal(res.body.recipe_id, id);
    assert.equal(res.body.original_name, "soup.png");
    assert.ok(res.headers.get("location")?.endsWith(`/recipes/${id}/images/${res.body.id}`));
  });

  it("is only for the author", async () => {
    const [{ cook, id }, other] = await Promise.all([cookWithRecipe(), newCook()]);
    const hidden = (await newRecipe(cook, { visibility: "private" })).recipe.id;
    const picture = png(10, 10);
    expectProblem(await upload(undefined, id, picture), 401, "unauthenticated");
    expectProblem(await upload(other, id, picture), 403, "forbidden");
    expectProblem(await upload(other, hidden, picture), 404, "not_found");
    expectProblem(await upload(cook, "no-such-recipe", picture), 404, "not_found");
    const image = (await upload(cook, id, picture)).body as Image;
    const path = `/recipes/${id}/images/${image.id}`;
    expectProblem(await api.get(path, { token: other.token }), 403, "forbidden");
    expectProblem(await api.delete(path, { token: other.token }), 403, "forbidden");
    expectProblem(await api.get(`/recipes/${hidden}/images/${image.id}`, { token: cook.token }), 404, "not_found"); // belongs to another recipe
  });

  it("must be multipart with exactly one part called file", async () => {
    const { cook, id } = await cookWithRecipe();
    const path = `/recipes/${id}/images`;
    expectProblem(await api.post(path, { token: cook.token, json: { file: "aGVsbG8=" } }), 415, "unsupported_media_type");
    expectProblem(await api.post(path, { token: cook.token, body: "x", headers: { "content-type": "image/png" } }), 415, "unsupported_media_type");
    expectInvalid(await upload(cook, id, png(10, 10), { field: "photo" }), "file");
    const two = new FormData();
    for (const name of ["a.png", "b.png"]) two.append("file", new Blob([new Uint8Array(png(10, 10))]), name);
    expectInvalid(await api.post(path, { token: cook.token, body: two }), "file");
  });

  it("is judged by its content, not by its name or type", async () => {
    const { cook, id } = await cookWithRecipe();
    const fakes = {
      "page.jpg": "<!doctype html><script>alert(1)</script>",
      "logo.png": '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      "old.webp": "GIF89a\u0001\u0000\u0001\u0000",
      "empty.png": "",
    };
    for (const [name, content] of Object.entries(fakes)) expectProblem(await upload(cook, id, Buffer.from(content, "latin1"), { name, type: "image/jpeg" }), 422, "unsupported_image");
    expectStatus(await upload(cook, id, png(10, 10), { name: "really-a-png.jpg", type: "image/jpeg" }), 202);
  });

  it("stores dangerous file names only as harmless text", async () => {
    const { cook, id } = await cookWithRecipe();
    for (const [name, shown] of [["../../etc/passwd", "passwd"], ["C:\\temp\\cake.png", "cake.png"]] as const) {
      const res = await upload(cook, id, png(10, 10), { name });
      expectStatus(res, 202);
      assert.equal(res.body.original_name, shown);
    }
    const long = await upload(cook, id, png(10, 10), { name: `${"x".repeat(5000)}.png` });
    expectStatus(long, 202);
    assert.ok(long.body.original_name.length <= 255);
  });
});

describe("limits", () => {
  // While the client is still sending, the connection may break before it can read the 413. So a few attempts are fair, but one must succeed.
  const tooLarge = Buffer.concat([png(10, 10), Buffer.alloc(LIMIT)]);
  async function refusesSize(attempt: () => Promise<number | undefined>): Promise<void> {
    for (let i = 0; i < 5; i++) {
      const status = await attempt();
      if (status === undefined) continue;
      return assert.equal(status, 413);
    }
    assert.fail("no attempt got an answer. Read a little more, or answer before you close the connection");
  }

  it("refuse more than 10 MiB when the length is announced", async () => {
    const { cook, id } = await cookWithRecipe();
    await refusesSize(() => upload(cook, id, tooLarge).then((r) => r.status, () => undefined));
  });

  it("refuse more than 10 MiB when the length is not announced", async () => {
    const { cook, id } = await cookWithRecipe();
    await refusesSize(() => uploadChunked(cook, id, tooLarge));
    assert.equal(await uploadChunked(cook, id, png(50, 50)), 202, "a small file without Content-Length is fine");
  });

  it("refuse decompression bombs by their header, quickly", async () => {
    const { cook, id } = await cookWithRecipe();
    const bombs = { "100 megapixels": hundredMegapixels(), "a header that claims 50,000 × 50,000": rawPng(50_000, 50_000, Buffer.alloc(20)) };
    for (const [what, bytes] of Object.entries(bombs)) {
      assert.ok(bytes.length < 100_000);
      const res = await upload(cook, id, bytes);
      expectProblem(res, 422, "too_many_pixels");
      assert.ok(res.ms < 2000, `${what} took ${res.ms.toFixed(0)} ms. Was it decoded?`);
    }
  });

  it("allow 10 images per recipe, also for parallel uploads", async () => {
    const { cook, id } = await cookWithRecipe();
    const results = await burst(12, () => upload(cook, id, png(20, 20)));
    assert.deepEqual(statusCounts(results), { "202": 10, "409": 2 });
    const refused = results.flatMap((r) => (r.status === "fulfilled" && r.value.status === 409 ? [r.value] : []));
    for (const r of refused) expectProblem(r, 409, "too_many_images");
  });
});

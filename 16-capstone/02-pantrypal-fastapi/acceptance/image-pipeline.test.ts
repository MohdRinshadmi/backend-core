/** Milestone M3: variants, hidden data, broken files and the CDN. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, expectProblem, expectStatus, requireService } from "../../tools/acceptance-kit.ts";
import {
  download, etagOf, finished, GPS_MARKER, newCook, newRecipe, phoneJpeg, pictureSize, png, rawPng, readyImage, upload, type Image, type Recipe,
} from "./helpers.ts";

before(() => requireService());
const sizes = (image: Pick<Image, "variants">) => Object.fromEntries(image.variants.map((v) => [`${v.size} ${v.format}`, `${v.width}x${v.height}`]));
const four = (thumb: string, large: string) => ({ "thumb webp": thumb, "thumb jpeg": thumb, "large webp": large, "large jpeg": large });

describe("variants", () => {
  it("have the promised sizes and formats, and can be cached for ever", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const image = await readyImage(cook, recipe.id, png(1200, 900));
    assert.deepEqual([image.width, image.height], [1200, 900]);
    assert.deepEqual(sizes(image), four("200x150", "800x600"));
    for (const v of image.variants) {
      const res = await download(v.url);
      assert.equal(res.status, 200);
      assert.deepEqual(pictureSize(res.bytes), { format: v.format, width: v.width, height: v.height }, "the file must match its description");
      assert.equal(res.headers.get("content-type"), `image/${v.format}`);
      assert.equal(res.headers.get("x-content-type-options"), "nosniff");
      const cache = res.headers.get("cache-control") ?? "";
      for (const part of ["public", "max-age=31536000", "immutable"]) assert.ok(cache.includes(part), `Cache-Control is "${cache}"`);
      assert.equal(res.headers.get("content-encoding"), null, "pictures are compressed already");
    }
  });

  it("fit tall pictures and never enlarge small ones", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const [tall, small] = await Promise.all([readyImage(cook, recipe.id, png(300, 1200)), readyImage(cook, recipe.id, png(120, 80))]);
    assert.deepEqual(sizes(tall), four("50x200", "200x800"));
    assert.deepEqual(sizes(small), four("120x80", "120x80"));
  });

  it("stand upright and contain no hidden data", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const original = phoneJpeg(); // stored as 40 × 20, to be shown as 20 × 40
    assert.ok(original.includes(GPS_MARKER) && original.includes("Exif"));
    const image = await readyImage(cook, recipe.id, original);
    assert.deepEqual([image.width, image.height], [20, 40]);
    assert.deepEqual(sizes(image), four("20x40", "20x40"));
    for (const v of image.variants) {
      const { bytes } = await download(v.url);
      assert.deepEqual(pictureSize(bytes), { format: v.format, width: 20, height: 40 });
      for (const hidden of [GPS_MARKER, "Exif", "EXIF"]) assert.ok(!bytes.includes(hidden), `${v.size} ${v.format} still contains ${hidden}`);
    }
  });
});

describe("processing", () => {
  it("reports a broken file and goes on with the next one", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const broken = await upload(cook, recipe.id, rawPng(300, 300, randomBytes(500))); // the header is fine, the pixels are noise
    expectStatus(broken, 202);
    await readyImage(cook, recipe.id, png(30, 30));
    const image = await finished(cook, broken.body);
    assert.deepEqual([image.status, image.failure_code, image.variants], ["failed", "unreadable", []]);
  });

  it("shows ready images in the recipe, under a new ETag", async () => {
    const cook = await newCook();
    const { recipe, etag } = await newRecipe(cook);
    const image = await readyImage(cook, recipe.id, png(400, 300));
    const res = await api.get<Recipe>(`/recipes/${recipe.id}`, { headers: { "if-none-match": etag } });
    expectStatus(res, 200); // 304 would hide the new photo from everybody who has the page
    assert.notEqual(etagOf(res), etag);
    assert.deepEqual(res.body.images.map((i) => i.id), [image.id]);
    const { data } = (await api.get(`/recipes?author_id=${cook.user.id}`)).body;
    assert.equal(data[0].thumbnail_url, image.variants.find((v) => v.size === "thumb" && v.format === "webp")!.url);
  });

  it("removes a deleted image, and only this one", async () => {
    const cook = await newCook();
    const [one, two] = await Promise.all([newRecipe(cook), newRecipe(cook)]);
    const photo = png(300, 200);
    const [first, second] = await Promise.all([readyImage(cook, one.recipe.id, photo), readyImage(cook, two.recipe.id, photo)]); // the same photo twice
    const path = `/recipes/${one.recipe.id}/images/${first.id}`;
    expectStatus(await api.delete(path, { token: cook.token }), 204);
    expectProblem(await api.get(path, { token: cook.token }), 404, "not_found");
    assert.deepEqual((await api.get(`/recipes/${one.recipe.id}`)).body.images, []);
    for (const v of second.variants) assert.equal((await download(v.url)).status, 200, "deleting a photo broke the same photo in another recipe");
  });
});

describe("the CDN", () => {
  it("answers the second request from its cache", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const { url } = (await readyImage(cook, recipe.id, png(500, 500))).variants[0]!;
    const first = await download(url);
    const second = await download(url);
    assert.equal(second.headers.get("x-cache"), "HIT");
    assert.ok(first.bytes.equals(second.bytes));
  });

  it("gets another URL for another picture", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const [a, b] = await Promise.all([readyImage(cook, recipe.id, png(60, 60)), readyImage(cook, recipe.id, png(60, 60))]);
    const urls = [...a.variants, ...b.variants].map((v) => v.url);
    assert.equal(new Set(urls).size, 8);
  });
});

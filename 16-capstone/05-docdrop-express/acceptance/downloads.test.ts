/** Milestone M5: streaming downloads with ranges, from their own origin. */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import http from "node:http";
import { before, describe, it } from "node:test";
import { api, config, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import {
  checked, download, downloadUrl, expectFields, getUpload, MiB, nameFrom, newFile, newTus, newUser, PART_BYTES, peakMemory, sendLarge, sha256, tryDownloadUrl, uploadFile, URL_TTL,
} from "./helpers.ts";

before(() => requireService());

/** Reads at most n bytes and then breaks the connection. */
function downloadSome(url: string, headers: Record<string, string>, n: number): Promise<{ status: number; bytes: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      const stop = () => { resolve({ status: res.statusCode!, bytes: Buffer.concat(chunks).subarray(0, n) }); req.destroy(); };
      res.on("data", (c: Buffer) => { chunks.push(c); size += c.length; if (size >= n) stop(); });
      res.on("end", stop);
    });
    req.on("error", reject);
  });
}

describe("the download origin", () => {
  it("M5: sends the file with safe headers", async () => {
    const dana = await newUser();
    const bytes = randomBytes(5000);
    const file = await newFile(dana, bytes, { name: "Rechnung für Zoë (2027).bin" });
    const answer = await tryDownloadUrl(dana, file.id);
    expectStatus(answer, 200);
    expectFields(answer.body, "url expires_at");
    assert.match(answer.headers.get("cache-control") ?? "", /no-store/);
    const res = await download(answer.body.url);
    assert.equal(res.status, 200);
    assert.ok(res.bytes.equals(bytes));
    assert.equal(res.headers.get("content-length"), "5000");
    assert.equal(res.headers.get("accept-ranges"), "bytes");
    assert.match(res.headers.get("etag") ?? "", /^"[^"]+"$/, "a strong ETag is needed to continue downloads");
    assert.equal(nameFrom(res.headers.get("content-disposition")), file.name);
    assert.match(res.headers.get("content-security-policy") ?? "", /\bsandbox\b/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.match(res.headers.get("cache-control") ?? "", /private.*no-store|no-store.*private/);

    const head = await download(answer.body.url, {}, "HEAD");
    assert.equal(head.status, 200);
    for (const h of ["content-length", "etag", "content-type", "content-disposition", "accept-ranges"]) assert.equal(head.headers.get(h), res.headers.get(h), `HEAD has another ${h}`);
  });

  it("M5: keeps quotes, commas and semicolons of a name inside the name", async () => {
    const dana = await newUser();
    for (const name of ['a"; filename="evil.exe', "a, b; c.txt", "100%25.txt"]) {
      const file = await newFile(dana, randomBytes(10), { name });
      const res = await download(await downloadUrl(dana, file.id));
      assert.equal(nameFrom(res.headers.get("content-disposition")), name);
    }
  });

  it("M5: is separated from the API", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    const url = new URL(await downloadUrl(dana, file.id));
    assert.notEqual(url.origin, new URL(config.baseUrl).origin, "files of users need an origin of their own");
    expectProblem(await api.get(url.pathname), 404, "not_found");
    expectStatus(await api.get(`${url.origin}/me`, { token: dana.token }), 404);
    assert.equal((await download(url.href)).headers.get("set-cookie"), null);
  });

  it("M5: accepts only its own addresses, for a few minutes, and only while the file exists", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    const url = await downloadUrl(dana, file.id);
    const last = url.at(-10)!; // not the very last character, because some of its bits may not count
    const changed = `${url.slice(0, -10)}${last === "A" ? "B" : "A"}${url.slice(-9)}`;
    assert.equal((await download(changed)).status, 404);
    await sleep(URL_TTL * 1000 + 1500);
    expectProblem(await api.get(url), 410, "url_expired");

    const fresh = await downloadUrl(dana, file.id);
    expectStatus(await api.delete(`/files/${file.id}`, { token: dana.token }), 204);
    assert.equal((await download(fresh)).status, 404);
  });

  it("M5: gives no address for files that are not ready", async () => {
    const dana = await newUser();
    const file = await checked(dana, (await uploadFile(dana, randomBytes(100), { sha256: sha256(randomBytes(1)) })).id);
    expectProblem(await tryDownloadUrl(dana, file.id), 409, "file_not_ready");
  });
});

describe("ranges", () => {
  it("M5: answers each kind of range correctly", async () => {
    const dana = await newUser();
    const bytes = randomBytes(1000);
    const file = await newFile(dana, bytes);
    const cases: [string, number, number, number][] = [ // header, status, first byte, end (not included)
      ["bytes=0-99", 206, 0, 100], ["bytes=900-", 206, 900, 1000], ["bytes=-100", 206, 900, 1000], ["bytes=990-5000", 206, 990, 1000], ["bytes=-5000", 206, 0, 1000],
      ["bytes=0-0", 206, 0, 1], ["bytes=999-", 206, 999, 1000],
      ["bytes=5-2", 200, 0, 1000], ["bytes=abc", 200, 0, 1000], ["items=0-1", 200, 0, 1000], ["bytes=0-1,5-6", 200, 0, 1000],
      ["bytes=1000-", 416, 0, 0], ["bytes=-0", 416, 0, 0],
    ];
    const url = await downloadUrl(dana, file.id);
    await Promise.all(cases.map(async ([range, status, from, to]) => {
      const res = await download(url, { range });
      assert.equal(res.status, status, range);
      if (status === 416) {
        assert.equal(res.headers.get("content-range"), "bytes */1000", range);
        return assert.equal(JSON.parse(res.bytes.toString()).code, "range_not_satisfiable");
      }
      assert.ok(res.bytes.equals(bytes.subarray(from, to)), `${range} returned other bytes`);
      assert.equal(res.headers.get("content-length"), String(to - from), range);
      assert.equal(res.headers.get("content-range"), status === 206 ? `bytes ${from}-${to - 1}/1000` : null, range);
    }));
    const head = await download(url, { range: "bytes=0-99" }, "HEAD");
    assert.deepEqual([head.status, head.headers.get("content-range")], [206, "bytes 0-99/1000"]);
  });

  it("M5: reads across the parts of the upload", async () => {
    const dana = await newUser();
    const bytes = randomBytes(PART_BYTES + MiB);
    const file = await newFile(dana, bytes);
    const res = await download(await downloadUrl(dana, file.id), { range: `bytes=${PART_BYTES - 10}-${PART_BYTES + 9}` });
    assert.equal(res.status, 206);
    assert.ok(res.bytes.equals(bytes.subarray(PART_BYTES - 10, PART_BYTES + 10)));
  });

  it("M5: continues only if the file is still the same", async () => {
    const dana = await newUser();
    const bytes = randomBytes(1000);
    const file = await newFile(dana, bytes);
    const url = await downloadUrl(dana, file.id);
    const etag = (await download(url, {}, "HEAD")).headers.get("etag")!;
    const same = await download(url, { range: "bytes=500-", "if-range": etag });
    assert.equal(same.status, 206);
    assert.ok(same.bytes.equals(bytes.subarray(500)));
    for (const other of ['"another-version"', `W/${etag}`]) {
      const res = await download(url, { range: "bytes=500-", "if-range": other });
      assert.equal(res.status, 200, `If-Range: ${other}`);
      assert.equal(res.bytes.length, 1000);
    }
  });

  it("M5: gets a file in pieces over a bad connection", async () => {
    const dana = await newUser();
    const bytes = randomBytes(6 * MiB);
    const file = await newFile(dana, bytes);
    const got: Buffer[] = [];
    let at = 0;
    while (at < bytes.length) {
      const part = await downloadSome(await downloadUrl(dana, file.id), { range: `bytes=${at}-` }, 2_500_000);
      assert.equal(part.status, 206);
      assert.ok(part.bytes.length > 0);
      got.push(part.bytes);
      at += part.bytes.length;
    }
    assert.equal(sha256(Buffer.concat(got)), sha256(bytes));
  });
});

describe("resources", () => {
  it("M5: stops reading from the storage when the client goes away", async () => {
    const dana = await newUser();
    const file = await newFile(dana, randomBytes(30 * MiB));
    const url = await downloadUrl(dana, file.id);
    const requests = await Promise.all(Array.from({ length: 10 }, () => new Promise<http.ClientRequest>((resolve, reject) => {
      const req = http.get(url, { agent: false }, (res) => { res.pause(); res.on("error", () => {}); resolve(req); }); // reads nothing, like a very slow phone
      req.on("error", reject);
    })));
    const active = async () => metricSum(await scrapeMetrics(), "downloads_active");
    try {
      await waitFor(async () => (await active()) >= 10, { what: "downloads_active to show 10 slow downloads" });
    } finally {
      for (const r of requests) { r.removeAllListeners("error"); r.on("error", () => {}); r.destroy(); }
    }
    await waitFor(async () => (await active()) === 0, { timeoutMs: 30_000, intervalMs: 300, what: "downloads_active to go back to 0. Is the storage stream closed when the client leaves?" });
  });

  it("M5: streams 1 GiB with less than 256 MB of memory", { timeout: 600_000 }, async (t) => {
    if (process.env.LARGE !== "true") return t.skip("LARGE is not true");
    const dana = await newUser();
    const upload = await newTus(dana, 1024 * MiB);
    const expected = await sendLarge(dana, upload, 1024 * MiB);
    const { file_id } = await getUpload(dana, upload.id);
    assert.equal((await checked(dana, file_id!, 300_000)).status, "ready");
    const url = await downloadUrl(dana, file_id!);
    const { result, peak } = await peakMemory(async () => {
      const hash = createHash("sha256");
      const res = await fetch(url);
      assert.equal(res.status, 200);
      const reader = res.body!.getReader();
      for (let r = await reader.read(); !r.done; r = await reader.read()) hash.update(r.value);
      return hash.digest("hex");
    });
    assert.equal(result, expected);
    assert.ok(peak < 256_000_000, `${config.metricsUrl} reported ${Math.round(peak / 1e6)} MB`);
  });
});

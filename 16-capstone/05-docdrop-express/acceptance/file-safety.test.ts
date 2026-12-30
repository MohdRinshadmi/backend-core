/** Milestone M7: files from strangers, checked by a worker that survives them. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, config, expectProblem, metricSum, parsePrometheus, requireService } from "../../tools/acceptance-kit.ts";
import {
  checked, download, downloadUrl, hundredMegapixels, MiB, nameFrom, newTus, newUser, png, tusPatch, fileOfTus, uploadFile, webpSize, zip, type StoredFile,
} from "./helpers.ts";

const run = promisify(exec);
before(() => requireService());

async function send(name: string, bytes: Buffer): Promise<StoredFile> {
  const dana = await newUser();
  return checked(dana, (await uploadFile(dana, bytes, { name })).id);
}
async function expectRejected(name: string, bytes: Buffer, code: string): Promise<void> {
  const file = await send(name, bytes);
  assert.deepEqual([name, file.status, file.rejection_code, file.media_type, file.has_thumbnail], [name, "rejected", code, null, false]);
}

describe("the real type", () => {
  it("M7: comes from the content, not from the name", async () => {
    const pdf = Buffer.from("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n", "latin1");
    const cases: [string, Buffer, string][] = [
      ["photo.png", png(20, 10), "image/png"], ["photo-without-ending", png(20, 10), "image/png"], ["letter.pdf", pdf, "application/pdf"],
      ["report.docx", zip([{ name: "[Content_Types].xml", data: Buffer.from("<Types/>") }, { name: "word/document.xml", data: Buffer.from("<x/>") }]), "application/zip"],
      ["notes.txt", Buffer.from("Grüße aus Köln\r\n"), "text/plain"], ["cars.txt", Buffer.from("BMW is a car brand.\n"), "text/plain"],
      ["page.html", Buffer.from("<!doctype html><script>alert(1)</script>"), "text/plain"],
      ["logo.svg", Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), "text/plain"],
      ["setup.exe", Buffer.concat([Buffer.from("MZ\x90\x00\x03\x00", "latin1"), Buffer.alloc(200)]), "application/octet-stream"],
    ];
    await Promise.all(cases.map(async ([name, bytes, type]) => {
      const file = await send(name, bytes);
      assert.deepEqual([name, file.status, file.media_type], [name, "ready", type], `rejection_code: ${file.rejection_code}`);
    }));
  });

  it("M7: refuses files that pretend to be something else", async () => {
    const html = Buffer.from("<!doctype html><script>alert(1)</script>");
    await Promise.all([
      expectRejected("holiday.jpg", html, "type_mismatch"), expectRejected("HOLIDAY.PNG", html, "type_mismatch"), expectRejected("invoice.pdf", png(5, 5), "type_mismatch"),
      expectRejected("files.zip", html, "type_mismatch"), expectRejected("photo.jpg", png(5, 5), "type_mismatch"),
    ]);
  });

  it("M7: never lets a browser run HTML or SVG of a user", async () => {
    const dana = await newUser();
    const name = "<script>alert(1)<_script>.html";
    const file = await checked(dana, (await uploadFile(dana, Buffer.from("<!doctype html><script>alert(document.cookie)</script>"), { name })).id);
    const res = await download(await downloadUrl(dana, file.id));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type")?.toLowerCase().replace(/\s/g, ""), "text/plain;charset=utf-8");
    assert.equal(nameFrom(res.headers.get("content-disposition")), name);
    assert.match(res.headers.get("content-security-policy") ?? "", /\bsandbox\b(?![^;]*allow-scripts)/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  });
});

describe("pictures", () => {
  it("M7: get a small WebP thumbnail with the same proportions", async () => {
    const dana = await newUser();
    const file = await checked(dana, (await uploadFile(dana, png(1600, 800), { name: "wide.png" })).id);
    assert.deepEqual([file.status, file.has_thumbnail], ["ready", true]);
    const res = await fetch(`${config.baseUrl}/files/${file.id}/thumbnail`, { headers: { authorization: `Bearer ${dana.token}` } });
    assert.deepEqual([res.status, res.headers.get("content-type")], [200, "image/webp"]);
    assert.deepEqual(webpSize(Buffer.from(await res.arrayBuffer())), { width: 320, height: 160 });

    const eve = await newUser();
    expectProblem(await api.get(`/files/${file.id}/thumbnail`, { token: eve.token }), 404, "not_found");
    const text = await checked(dana, (await uploadFile(dana, Buffer.from("hello"), { name: "a.txt" })).id);
    assert.equal(text.has_thumbnail, false);
    expectProblem(await api.get(`/files/${text.id}/thumbnail`, { token: dana.token }), 404, "not_found");
  });

  it("M7: are refused if they are broken, or become huge when they are opened", async () => {
    const good = png(200, 200);
    await Promise.all([
      expectRejected("bomb.png", hundredMegapixels(), "image_too_large"),
      expectRejected("cut.png", good.subarray(0, 60), "corrupt_file"),
    ]);
  });
});

describe("archives", () => {
  it("M7: are counted without trusting them", async () => {
    const file = await send("letters.zip", zip([{ name: "a.txt", data: Buffer.from("hello") }, { name: "b/c.txt", data: Buffer.from("world!") }]));
    assert.deepEqual([file.status, file.media_type, file.archive], ["ready", "application/zip", { entries: 2, unpacked_size: 11 }]);
  });

  it("M7: with lots of air inside are fine as long as they are small", async () => {
    const file = await send("log.zip", zip([{ name: "log.txt", data: Buffer.alloc(2 * MiB) }]));
    assert.equal(file.status, "ready", `rejection_code: ${file.rejection_code}`);
  });

  it("M7: are refused if they are bombs, lie about their size, lead out of the folder, or are cut off", async () => {
    const zeros = Buffer.alloc(50_000_000);
    const good = zip([{ name: "a.txt", data: randomBytes(500) }]);
    await Promise.all([
      expectRejected("bomb.zip", zip([{ name: "zeros", data: zeros }]), "archive_bomb"),
      expectRejected("bomb.docx", zip([{ name: "zeros", data: zeros }]), "archive_bomb"),
      expectRejected("liar.zip", zip([{ name: "zeros", data: zeros, claim: 1000 }]), "archive_bomb"),
      expectRejected("many.zip", zip(Array.from({ length: 10_001 }, (_, i) => ({ name: `${i}`, data: Buffer.from("x") }))), "archive_bomb"),
      expectRejected("slip.zip", zip([{ name: "../../app/server.js", data: Buffer.from("x") }]), "unsafe_archive"),
      expectRejected("root.zip", zip([{ name: "/etc/cron.d/x", data: Buffer.from("x") }]), "unsafe_archive"),
      expectRejected("cut.zip", good.subarray(0, 200), "corrupt_file"),
    ]);
  });
});

describe("the worker", () => {
  it("M7: finishes a file although it was killed in the middle", { timeout: 180_000 }, async (t) => {
    const cmd = process.env.WORKER_KILL_CMD;
    if (!cmd) return t.skip("WORKER_KILL_CMD is not set");
    const dana = await newUser();
    const files = await Promise.all(Array.from({ length: 6 }, () => uploadFile(dana, png(3000, 2000), { name: "photo.png" })));
    await run(cmd, { timeout: 60_000 });
    for (const f of files) assert.equal((await checked(dana, f.id, 120_000)).status, "ready");
  });

  it("M7: keeps the event loop free during large uploads", { timeout: 300_000 }, async (t) => {
    if (process.env.LARGE !== "true") return t.skip("LARGE is not true");
    const targets = [config.metricsUrl, process.env.WORKER_METRICS_URL].filter((u) => u !== undefined && u !== "") as string[];
    const lag = async (url: string) => metricSum(parsePrometheus((await api.get(url)).text), "nodejs_eventloop_lag_p99_seconds");
    const dana = await newUser();
    const bytes = randomBytes(40 * MiB);
    await Promise.all(targets.map(lag)); // prom-client starts to measure again after each scrape
    await Promise.all(Array.from({ length: 8 }, async () => {
      const upload = await newTus(dana, bytes.length);
      const res = await tusPatch(dana, upload.path, 0, bytes);
      assert.equal(res.status, 204);
      assert.equal((await fileOfTus(dana, upload)).status, "ready");
    }));
    for (const url of targets) {
      const seconds = await lag(url);
      assert.ok(seconds < 0.05, `${url} reported a p99 lag of ${Math.round(seconds * 1000)} ms`);
    }
  });
});

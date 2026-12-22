/**
 * Why GET must be safe: one innocent crawler, two versions of the same blog.
 * Run: npx tsx 01-http-fundamentals/17-safe-methods/code/crawler.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

function blog(unsafeGets: boolean) {
  const posts = new Map([1, 2, 3].map((id) => [id, `Post ${id}`]));
  let views = 0;
  const server = http.createServer((req, res) => {
    const self = `http://localhost:${(server.address() as AddressInfo).port}`;
    if (!SAFE.has(req.method!) && req.headers.origin && req.headers.origin !== self)
      return void res.writeHead(403).end("cross-site write refused");

    const id = Number(/^\/posts\/(\d+)/.exec(req.url!)?.[1]);
    const isDelete = unsafeGets ? req.url!.endsWith("/delete") : req.method === "DELETE";
    if (id && isDelete) {
      posts.delete(id);
      return void res.writeHead(204).end();
    }
    views++; // an incidental side effect, which is fine on a GET
    if (req.url === "/") {
      const remove = (n: number) => unsafeGets
        ? `<a href="/posts/${n}/delete">delete</a>`
        : `<button onclick="fetch('/posts/${n}',{method:'DELETE'})">delete</button>`;
      return void res.end([...posts.keys()].map((n) => `<a href="/posts/${n}">read</a> ${remove(n)}`).join("\n"));
    }
    res.writeHead(posts.has(id) ? 200 : 404).end(posts.get(id));
  });
  return { server, posts, views: () => views };
}

/** Follows every link it finds, like a search engine, a link preview or a prefetcher. */
async function crawl(base: string) {
  const seen = new Set<string>();
  const queue = ["/"];
  for (let url = queue.shift(); url; url = queue.shift()) {
    if (seen.has(url)) continue;
    seen.add(url);
    const html = await (await fetch(base + url)).text();
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) queue.push(href);
  }
  return seen.size;
}

for (const unsafeGets of [true, false]) {
  const b = blog(unsafeGets);
  await new Promise<void>((r) => b.server.listen(0, r));
  const base = `http://localhost:${(b.server.address() as AddressInfo).port}`;
  const pages = await crawl(base);
  console.log(`${unsafeGets ? "GET /delete links" : "DELETE by button "}: crawler opened ${pages} URLs, ${b.posts.size} of 3 posts left`);
  assert.equal(b.posts.size, unsafeGets ? 0 : 3);
  assert.ok(b.views() > 0);

  if (!unsafeGets) {
    const attack = await fetch(base + "/posts/1", { method: "DELETE", headers: { origin: "https://evil.example" } });
    assert.equal(attack.status, 403);
    assert.equal((await fetch(base + "/posts/1", { method: "DELETE" })).status, 204); // a deliberate delete works
    assert.equal(b.posts.size, 2);
  }
  b.server.close();
  b.server.closeAllConnections();
}
console.log("the crawler did nothing wrong; the first blog did");

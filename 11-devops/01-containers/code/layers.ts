/**
 * What an image and a container really are: layers addressed by their content, a union of them,
 * copy-on-write for the running container, and why deleting a file in a later layer saves nothing.
 * Run: npx tsx 11-devops/01-containers/code/layers.ts
 */
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const MB = 1024 * 1024;
const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);

// ── A layer: a set of file changes. null is a "whiteout": deleted in this layer ──
type File = { content: string; size: number };
type Changes = Map<string, File | null>;
class Layer {
  readonly digest: string;
  readonly size: number;
  constructor(readonly changes: Changes) {
    const body = [...changes].sort(([a], [b]) => a.localeCompare(b)).map(([p, f]) => `${p}\0${f ? f.content : "<whiteout>"}`).join("\n");
    this.digest = `sha256:${sha(body)}`; // the name IS the content: same files, same digest
    this.size = [...changes.values()].reduce((s, f) => s + (f?.size ?? 0), 0);
  }
}
const layer = (files: Record<string, [string, number] | null>) =>
  new Layer(new Map(Object.entries(files).map(([p, f]) => [p, f && { content: f[0], size: f[1] }])));

// ── A store keeps each layer once, by digest (registry, or the disk of a server) ──
class Store {
  layers = new Map<string, Layer>();
  put(...ls: Layer[]) { const fresh = ls.filter((l) => !this.layers.has(l.digest)); for (const l of fresh) this.layers.set(l.digest, l); return fresh; }
  get bytes() { return [...this.layers.values()].reduce((s, l) => s + l.size, 0); }
}
type Image = { name: string; layers: Layer[] };
const imageSize = (img: Image) => img.layers.reduce((s, l) => s + l.size, 0);

// ── The union view: look from the top layer down. A whiteout hides what lies below ──
function read(img: Image, path: string, upper?: Changes): File | undefined {
  for (const changes of [upper, ...[...img.layers].reverse().map((l) => l.changes)]) {
    if (changes?.has(path)) return changes.get(path) ?? undefined;
  }
}

// 1. Ten services built on the same base: each shared layer is stored and pulled once
const debian = layer({ "/bin/sh": ["dash 0.5.12", 70 * MB], "/etc/motd": ["Welcome", 1] });
const node = layer({ "/usr/local/bin/node": ["node 22.12.0", 110 * MB] });
const services = Array.from({ length: 10 }, (_, i): Image => ({
  name: `service-${i}`,
  layers: [debian, node, layer({ "/app/node_modules": [`deps of ${i}`, 40 * MB] }), layer({ "/app/dist/server.js": [`code of ${i}`, 2 * MB] })],
}));
{
  const store = new Store();
  const pulled = services.map((s) => store.put(...s.layers).reduce((sum, l) => sum + l.size, 0));
  const naive = services.reduce((s, img) => s + imageSize(img), 0);
  console.log(`10 images:  ${(naive / MB).toFixed(0)} MB if each kept its own copy, ${(store.bytes / MB).toFixed(0)} MB with shared layers`);
  console.log(`pull:       first image ${(pulled[0] / MB).toFixed(0)} MB, each further one ${(pulled[1] / MB).toFixed(0)} MB`);
  assert.equal(store.bytes, (70 + 110 + 10 * 42) * MB + 1);
  assert.equal(pulled[1], 42 * MB);
}

// 2. Two containers of the same image. Each has its own thin writable layer on top (copy-on-write)
{
  const img = services[0];
  const before = img.layers.map((l) => l.digest).join();
  const a: Changes = new Map(), b: Changes = new Map();
  a.set("/app/config.json", { content: '{"debug":true}', size: 14 }); // written: lands in a's upper layer
  a.set("/etc/motd", null); // deleted: only a whiteout in a's upper layer
  console.log(`\ncontainer a sees /etc/motd: ${read(img, "/etc/motd", a)?.content ?? "(deleted)"}   container b: ${read(img, "/etc/motd", b)?.content}`);
  console.log(`container a sees config:    ${read(img, "/app/config.json", a)?.content}   container b: ${read(img, "/app/config.json", b)?.content ?? "(none)"}`);
  assert.equal(read(img, "/etc/motd", a), undefined);
  assert.equal(read(img, "/etc/motd", b)?.content, "Welcome");
  assert.equal(img.layers.map((l) => l.digest).join(), before); // the image did not change at all
  console.log("the image is unchanged. Remove container a, and its changes are gone (unless they were in a volume)");
}

// 3. Deleting in a later layer hides a file, but every layer is still shipped
{
  const separate: Image = { name: "separate", layers: [debian,
    layer({ "/usr/bin/gcc": ["gcc", 100 * MB], "/var/cache/apt/archives": ["debs", 150 * MB] }), // RUN apt-get install …
    layer({ "/var/cache/apt/archives": null }), // RUN rm -rf /var/cache/apt
  ] };
  const together: Image = { name: "together", layers: [debian, layer({ "/usr/bin/gcc": ["gcc", 100 * MB] })] }; // RUN install && rm in one step
  console.log(`\nRUN install, then RUN rm:  ${(imageSize(separate) / MB).toFixed(0)} MB      RUN install && rm:  ${(imageSize(together) / MB).toFixed(0)} MB`);
  assert.equal(read(separate, "/var/cache/apt/archives"), undefined); // invisible in the container…
  assert.ok(imageSize(separate) - imageSize(together) === 150 * MB); // …but still downloaded by everybody

  // The same with a secret: COPY .npmrc, RUN npm ci, RUN rm .npmrc
  const leaky: Image = { name: "leaky", layers: [node,
    layer({ "/app/.npmrc": ["//registry.npmjs.org/:_authToken=npm_SECRET123", 60] }),
    layer({ "/app/node_modules": ["deps", 40 * MB] }),
    layer({ "/app/.npmrc": null }),
  ] };
  // Anybody who can pull the image can unpack its layers (docker save, then tar): no special tools needed
  const found = leaky.layers.flatMap((l) => [...l.changes].filter(([p, f]) => p.endsWith(".npmrc") && f).map(([, f]) => f!.content));
  console.log(`container sees /app/.npmrc: ${read(leaky, "/app/.npmrc") ? "yes" : "no"}   but unpacking layer 2 shows: ${found[0]}`);
  assert.equal(read(leaky, "/app/.npmrc"), undefined);
  assert.match(found[0], /SECRET123/);
}

// 4. Same content, same digest: rebuilds can be shared. A timestamp in a file breaks that
{
  const build = (stamp?: string) => layer({ "/app/dist/server.js": ["code v1", 2 * MB], ...(stamp ? { "/app/BUILD_TIME": [stamp, 25] } : {}) });
  const [x, y] = [build(), build()];
  const [p, q] = [build("2026-12-22T10:00:00Z"), build("2026-12-22T10:05:00Z")];
  console.log(`\nbuilt twice from the same files:     ${x.digest} = ${y.digest}`);
  console.log(`built twice with a timestamp inside:  ${p.digest} ≠ ${q.digest}   (no cache, no sharing, a new pull)`);
  assert.equal(x.digest, y.digest);
  assert.notEqual(p.digest, q.digest);
}

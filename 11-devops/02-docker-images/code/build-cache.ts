/**
 * A tiny image builder with Docker's cache rules: the order of instructions, .dockerignore,
 * multi-stage sizes, tags that move, and who receives SIGTERM.
 * Run: npx tsx 11-devops/02-docker-images/code/build-cache.ts
 */
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);
type File = { content: string; mb: number };
type Context = Map<string, File>;

// What some RUN steps cost and produce (seconds, files they create)
const RUNS: Record<string, { seconds: number; makes: Record<string, File> }> = {
  "npm ci": { seconds: 45, makes: { "node_modules/bcrypt/binding.node": { content: "linux-x64", mb: 300 } } },
  "npm run build": { seconds: 15, makes: { "dist/server.js": { content: "compiled", mb: 3 } } },
};

const glob = (pattern: string, path: string) =>
  pattern === "." || path === pattern || path.startsWith(pattern + "/") || new RegExp(`^${pattern.replace(/\./g, "\\.").replace(/\*/g, "[^/]*")}$`).test(path);

// ── The builder: every instruction is a layer. Its cache key = parent key + instruction + content of copied files ──
class Builder {
  cache = new Set<string>();
  build(dockerfile: string[], context: Context, ignore: string[] = []) {
    const sent = new Map([...context].filter(([p]) => !ignore.some((i) => glob(i, p)))); // the build context
    const fs = new Map<string, File>();
    let key = "", seconds = 0, rebuilt: string[] = [], dirty = false;
    for (const line of dockerfile) {
      const [op, ...rest] = line.split(" ");
      const copied = op === "COPY" ? [...sent].filter(([p]) => rest.slice(0, -1).some((s) => glob(s, p))) : [];
      key = sha(key + line + copied.map(([p, f]) => p + f.content).join());
      if (op === "COPY") for (const [p, f] of copied) fs.set(p, f); // a later COPY overwrites what RUN made
      if (op === "RUN") for (const [p, f] of Object.entries(RUNS[rest.join(" ")].makes)) fs.set(p, f);
      if (this.cache.has(key) && !dirty) continue; // CACHED
      dirty = true; // once one step misses, all after it miss as well
      this.cache.add(key);
      rebuilt.push(line);
      seconds += op === "RUN" ? RUNS[rest.join(" ")].seconds : 1;
    }
    return { seconds, rebuilt, fs, contextMb: [...sent.values()].reduce((s, f) => s + f.mb, 0) };
  }
}

const project = (commit: number, lock = "lock v1"): Context => new Map([
  ["package.json", { content: "deps", mb: 0.01 }],
  ["package-lock.json", { content: lock, mb: 0.3 }],
  ["src/server.ts", { content: `code of commit ${commit}`, mb: 0.1 }],
  ["node_modules/bcrypt/binding.node", { content: "win32-x64", mb: 300 }], // installed on the developer's laptop
  [".git/objects/pack", { content: "history", mb: 80 }],
  [".env", { content: "DATABASE_URL=postgres://admin:hunter2@db/prod", mb: 0.001 }],
]);
const IGNORE = ["node_modules", ".git", ".env", "dist"];

// 1. The order of instructions decides how much is rebuilt after a commit
const careless = ["FROM node:22-slim", "WORKDIR /app", "COPY . .", "RUN npm ci", "RUN npm run build"];
const careful = ["FROM node:22-slim", "WORKDIR /app", "COPY package.json package-lock.json ./", "RUN npm ci", "COPY . .", "RUN npm run build"];
{
  const totals = [careless, careful].map((dockerfile) => {
    const b = new Builder();
    b.build(dockerfile, project(0), IGNORE); // the first build fills the cache
    let total = 0;
    for (let c = 1; c <= 20; c++) total += b.build(dockerfile, project(c, c % 10 === 0 ? `lock v${c}` : "lock v1"), IGNORE).seconds;
    return total;
  });
  const b = new Builder();
  b.build(careful, project(0), IGNORE);
  console.log(`20 commits, 2 of them change dependencies:  COPY . . first: ${totals[0]} s   package files first: ${totals[1]} s`);
  console.log(`  after a code change, the careful file rebuilds only: ${b.build(careful, project(1), IGNORE).rebuilt.join(" | ")}`);
  assert.equal(totals[0], 20 * (1 + 45 + 15));
  assert.ok(totals[1] < totals[0] / 2);
}

// 2. Without .dockerignore: a huge context, the laptop's node_modules over the Linux ones, and the .env in the image
{
  const naked = new Builder().build(careful, project(0)); // COPY . . after npm ci: the laptop's files win
  const clean = new Builder().build(careful, project(0), IGNORE);
  console.log(`\nwithout .dockerignore: context ${naked.contextMb.toFixed(0)} MB, bcrypt built for ${naked.fs.get("node_modules/bcrypt/binding.node")!.content}, .env in image: ${naked.fs.has(".env")}`);
  console.log(`with .dockerignore:    context ${clean.contextMb.toFixed(1)} MB, bcrypt built for ${clean.fs.get("node_modules/bcrypt/binding.node")!.content}, .env in image: ${clean.fs.has(".env")}`);
  assert.equal(naked.fs.get("node_modules/bcrypt/binding.node")!.content, "win32-x64"); // crashes on start: wrong platform
  assert.ok(naked.fs.has(".env") && !clean.fs.has(".env"));
}

// 3. Multi-stage: the final image takes only what is needed to run (typical sizes, uncompressed)
{
  const variants: [string, [string, number][]][] = [
    ["one stage, node:22", [["base", 1100], ["all dependencies", 350], ["sources", 5], ["build output", 3]]],
    ["one stage, node:22-slim", [["base", 220], ["all dependencies", 350], ["sources", 5], ["build output", 3]]],
    ["multi-stage, final node:22-slim", [["base", 220], ["production dependencies", 60], ["build output", 3]]],
    ["multi-stage, final distroless", [["base", 130], ["production dependencies", 60], ["build output", 3]]],
  ];
  console.log("\nfinal image                          MB    pulled by 20 nodes at 50 MB/s");
  const sizes = variants.map(([name, layers]) => {
    const mb = layers.reduce((s, [, m]) => s + m, 0);
    console.log(`  ${name.padEnd(35)}${String(mb).padStart(5)}    ${(mb / 50).toFixed(0).padStart(3)} s each`);
    return mb;
  });
  assert.ok(sizes[2] < sizes[0] / 5);
}

// 4. A tag is a name that can move. A digest cannot
{
  const registry = new Map([["node:22-slim", "sha256:a1a1 (22.12.0)"]]);
  const resolve = (from: string) => (from.includes("@") ? from.split("@")[1] : registry.get(from)!);
  const monday = resolve("node:22-slim");
  registry.set("node:22-slim", "sha256:b2b2 (22.13.0)"); // the maintainers publish a new patch release
  const friday = resolve("node:22-slim");
  const pinned = resolve("node:22-slim@sha256:a1a1 (22.12.0)");
  console.log(`\nsame commit built Monday and Friday: base ${monday} vs ${friday}. Pinned by digest: ${pinned}`);
  assert.notEqual(monday, friday);
  assert.equal(pinned, monday);
}

// 5. docker stop sends SIGTERM to PID 1, waits 10 s, then SIGKILL. PID 1 ignores signals it has no handler for
{
  type Setup = { cmd: string; pid1: string; forwards: boolean; handler: boolean };
  const stop = (s: Setup) => {
    const nodeIsPid1 = s.pid1 === "node";
    const reachesNode = nodeIsPid1 || s.forwards;
    if (!reachesNode) return "killed after 10 s";
    if (s.handler) return "finishes requests, exits";
    return nodeIsPid1 ? "killed after 10 s" : "exits at once"; // no handler: the default action applies only below PID 1
  };
  const setups: Setup[] = [
    { cmd: "CMD npm start", pid1: "sh", forwards: false, handler: true },
    { cmd: 'ENTRYPOINT ["./start.sh"], no exec in it', pid1: "sh", forwards: false, handler: true },
    { cmd: 'CMD ["node", "dist/server.js"], no handler', pid1: "node", forwards: true, handler: false },
    { cmd: 'CMD ["node", "dist/server.js"], with --init', pid1: "tini", forwards: true, handler: false },
    { cmd: 'CMD ["node", "dist/server.js"] + handler', pid1: "node", forwards: true, handler: true },
  ];
  console.log("\ndocker stop with                                 PID 1   result");
  for (const s of setups) console.log(`  ${s.cmd.padEnd(47)}${s.pid1.padEnd(8)}${stop(s)}`);
  assert.deepEqual(setups.map(stop), ["killed after 10 s", "killed after 10 s", "killed after 10 s", "exits at once", "finishes requests, exits"]);
}

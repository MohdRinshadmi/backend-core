/**
 * Git from the inside: we write blobs, trees and commits by hand (SHA-1 of a header plus content, zlib-compressed into
 * .git/objects), point a branch at our commit, and let the real git read, log and verify it. Then: snapshots that store
 * each unique file once, branches that are 41-byte files, and why rewriting one old commit changes every later hash.
 * Needs git on the PATH.  Run: npx tsx 15-development-workflow/01-git-internals/code/objects.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const dir = mkdtempSync(join(tmpdir(), "git-internals-"));
const env = { ...process.env, GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.com", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.com", GIT_AUTHOR_DATE: "1700000000 +0000", GIT_COMMITTER_DATE: "1700000000 +0000" };
const git = (...args: string[]) => execFileSync("git", ["-C", dir, "-c", "core.autocrlf=false", ...args], { env, encoding: "utf8" }).trim();
const gitIn = (input: string, ...args: string[]) => execFileSync("git", ["-C", dir, ...args], { env, encoding: "utf8", input });
git("init", "-q", "-b", "main");

// ── 1. An object is "<type> <size>\0<content>", named by its SHA-1 ──
function writeObject(type: "blob" | "tree" | "commit", content: Buffer) {
  const store = Buffer.concat([Buffer.from(`${type} ${content.length}\0`), content]);
  const id = createHash("sha1").update(store).digest("hex");
  mkdirSync(join(dir, ".git", "objects", id.slice(0, 2)), { recursive: true });
  writeFileSync(join(dir, ".git", "objects", id.slice(0, 2), id.slice(2)), deflateSync(store));
  return id;
}
const hello = Buffer.from("hello, git\n");
const blobId = writeObject("blob", hello);
writeFileSync(join(dir, "hello.txt"), hello);
const gitsId = git("hash-object", "hello.txt");
console.log("1. A blob is the file's bytes behind a header, named by SHA-1 of both");
console.log(`   our hash:  ${blobId}\n   git's:     ${gitsId}`);
assert.equal(blobId, gitsId);

// ── 2. A tree lists names, modes and object IDs. A commit points to a tree and its parents. ──
function tree(entries: { mode: string; name: string; id: string }[]) {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : 1));
  return writeObject("tree", Buffer.concat(sorted.map((e) => Buffer.concat([Buffer.from(`${e.mode} ${e.name}\0`), Buffer.from(e.id, "hex")]))));
}
function commit(treeId: string, parents: string[], message: string) {
  const who = "Ada <ada@example.com> 1700000000 +0000";
  const body = [`tree ${treeId}`, ...parents.map((p) => `parent ${p}`), `author ${who}`, `committer ${who}`, "", message, ""].join("\n");
  return writeObject("commit", Buffer.from(body));
}
const readme = writeObject("blob", Buffer.from("# Demo\n"));
const t1 = tree([{ mode: "100644", name: "hello.txt", id: blobId }, { mode: "100644", name: "README.md", id: readme }]);
const c1 = commit(t1, [], "Add hello and readme");
const t2 = tree([{ mode: "100644", name: "hello.txt", id: writeObject("blob", Buffer.from("hello, git internals\n")) }, { mode: "100644", name: "README.md", id: readme }]);
const c2 = commit(t2, [c1], "Expand greeting");
writeFileSync(join(dir, ".git", "refs", "heads", "main"), c2 + "\n"); // a branch is a file holding a commit ID
console.log("\n2. Two commits written by hand, main pointed at the second. The real git reads them:");
console.log(git("log", "--format=%h %s").split("\n").map((l) => `   ${l}`).join("\n"));
console.log(`   git show HEAD:hello.txt -> ${JSON.stringify(git("show", "HEAD:hello.txt"))}`);
git("fsck", "--strict"); // throws if any object is malformed
console.log("   git fsck --strict: no errors");
assert.equal(git("rev-parse", "HEAD"), c2);
assert.equal(git("cat-file", "-t", t1), "tree");
console.log(`   README.md has the same blob in both trees: ${readme.slice(0, 7)}, stored once`);

// ── 3. Snapshots, deduplicated: a 1 MB file and 50 commits that each change a small file ──
git("reset", "-q", "--hard");
const big = randomBytes(1024 * 1024); // random bytes do not compress: what you see is deduplication alone
writeFileSync(join(dir, "big.bin"), big);
git("add", "."); git("commit", "-q", "-m", "Add big file");
for (let i = 0; i < 50; i++) { writeFileSync(join(dir, "counter.txt"), `${i}\n`); git("add", "counter.txt"); git("commit", "-q", "-m", `Bump counter to ${i}`); }
const counts = Object.fromEntries(git("count-objects", "-v").split("\n").map((l) => l.split(": ")));
const looseBytes = (Number(counts["size"]) + Number(counts["size-pack"])) * 1024; // loose objects plus packs, in bytes
const commits = Number(git("rev-list", "--count", "HEAD"));
const bigBlobs = git("rev-list", "--objects", "--all").split("\n").filter((l) => l.endsWith(" big.bin")).length;
console.log(`\n3. ${commits} commits, every one a full snapshot that includes the 1 MB big.bin:`);
console.log(`   distinct big.bin blobs: ${bigBlobs}   all objects on disk: ${(looseBytes / 1024 / 1024).toFixed(2)} MB, not ${commits} MB`);
assert.equal(bigBlobs, 1); assert.ok(looseBytes < 1.2 * 1024 * 1024);

// ── 4. A branch is a 41-byte file; creating 1,000 is instant ──
const head = git("rev-parse", "HEAD");
const t = performance.now();
gitIn(Array.from({ length: 1000 }, (_, i) => `create refs/heads/feature-${i} ${head}\n`).join(""), "update-ref", "--stdin");
const ms = performance.now() - t;
const refSize = readFileSync(join(dir, ".git", "refs", "heads", "feature-0")).length;
const branches = git("branch", "--list", "feature-*").split("\n").length;
console.log(`\n4. ${branches.toLocaleString("en-US")} branches created in ${ms.toFixed(0)} ms, no files copied. Each branch is a ${refSize}-byte file: a commit ID and a newline.`);
assert.equal(refSize, 41); assert.equal(branches, 1000);

// ── 5. History is a hash chain: change one old commit and every later ID changes ──
const original = [c1, c2];
const c1b = commit(t1, [], "Add hello and README"); // only the message's case changed
const c2b = commit(t2, [c1b], "Expand greeting"); // same tree, same message, new parent
console.log("\n5. Change the message of the first commit and rebuild:");
console.log(`   first:  ${original[0].slice(0, 7)} -> ${c1b.slice(0, 7)}`);
console.log(`   second: ${original[1].slice(0, 7)} -> ${c2b.slice(0, 7)}   (nothing in it changed except its parent's ID)`);
console.log("   anyone who based work on the old commits now has a different history: rewrite only what is not shared.");
assert.notEqual(c2b, c2);

rmSync(dir, { recursive: true, force: true, maxRetries: 5 });

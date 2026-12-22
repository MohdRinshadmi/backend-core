/**
 * Four lessons in invalidation: forgotten copies, versions, commit order, and a change log.
 * Run: npx tsx 05-caching/04-invalidation/code/invalidation.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inval-"));
const file = path.join(dir, "app.db");
const db = new DatabaseSync(file);
db.exec(`PRAGMA journal_mode = WAL;
         CREATE TABLE users (id INTEGER PRIMARY KEY, team_id INT NOT NULL, name TEXT NOT NULL);
         INSERT INTO users VALUES (1, 7, 'Ada'), (2, 7, 'Bob'), (3, 8, 'Cy');`);
const reader = new DatabaseSync(file); // a second connection, like another request

const cache = new Map<string, string>(); // TTLs are left out, so that mistakes stay visible
let dbReads = 0;
function cached<T>(key: string, load: () => T): T {
  const hit = cache.get(key);
  if (hit !== undefined) return JSON.parse(hit) as T;
  dbReads++;
  const v = load();
  cache.set(key, JSON.stringify(v));
  return v;
}
const userName = (id: number, from = db) =>
  cached(`user:${id}`, () => (from.prepare("SELECT name FROM users WHERE id = ?").get(id) as { name: string }).name);
const rename = (id: number, name: string) => db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name, id);

// 1. The forgotten copy
const namesOf = (team: number) =>
  (db.prepare("SELECT name FROM users WHERE team_id = ? ORDER BY id").all(team) as { name: string }[]).map((r) => r.name);
const teamPage = (team: number) => cached(`page:team:${team}`, () => namesOf(team));
userName(1); teamPage(7);
rename(1, "Ada L.");
cache.delete("user:1");
assert.equal(userName(1), "Ada L.");
assert.deepEqual(teamPage(7), ["Ada", "Bob"]); // nobody thought of this key
console.log("1. deleted user:1, but the team page still shows", teamPage(7));

// 2a. Cache entities, and let the page hold only IDs
const teamIds = (team: number) => cached(`ids:team:${team}`, () =>
  (db.prepare("SELECT id FROM users WHERE team_id = ? ORDER BY id").all(team) as { id: number }[]).map((r) => r.id));
const teamByEntity = (team: number) => teamIds(team).map((id) => userName(id)); // with Redis: one MGET
teamByEntity(7);
rename(2, "Bob M.");
cache.delete("user:2"); // a single key
assert.deepEqual(teamByEntity(7), ["Ada L.", "Bob M."]);
console.log("2. a page built from entities is right after one delete");

// 2b. Or a version in the key, for anything derived from the team
const version = (team: number) => cache.get(`ver:team:${team}`) ?? "0";
const listPage = (team: number, page: number) =>
  cached(`team:${team}:v${version(team)}:page:${page}`, () => namesOf(team).slice(page, page + 1));
for (const p of [0, 1]) listPage(7, p);
listPage(8, 0);
rename(1, "Ada Lovelace");
cache.set("ver:team:7", String(Date.now())); // every page of team 7 is out of reach at once
cache.delete("user:1");
dbReads = 0;
assert.deepEqual([listPage(7, 0), listPage(7, 1)], [["Ada Lovelace"], ["Bob M."]]);
listPage(8, 0);
assert.equal(dbReads, 2); // the pages of team 8 were not touched
console.log("   one version bump renewed all pages of team 7, and none of team 8");

// 3. Deleting before COMMIT
cache.clear();
db.exec("BEGIN IMMEDIATE");
rename(3, "Cyrus");
cache.delete("user:3"); // too early
assert.equal(userName(3, reader), "Cy"); // another request still sees the old row, and caches it
db.exec("COMMIT");
assert.equal(userName(3), "Cy"); // and it stays
console.log("3. deleted before COMMIT: the cache says", userName(3), "and the database says", namesOf(8)[0]);
cache.delete("user:3"); // after COMMIT, as it should be
assert.equal(userName(3), "Cyrus");

// 4. Let the database say what changed. Debezium reads the real log; a trigger shows the idea.
db.exec(`CREATE TABLE changes (seq INTEGER PRIMARY KEY AUTOINCREMENT, cache_key TEXT NOT NULL);
         CREATE TRIGGER user_changed AFTER UPDATE ON users BEGIN INSERT INTO changes (cache_key) VALUES ('user:' || new.id); END;`);
let position = 0; // a real consumer stores this, and continues from it after a restart
function relay(): string[] {
  const rows = reader.prepare("SELECT seq, cache_key FROM changes WHERE seq > ? ORDER BY seq").all(position) as { seq: number; cache_key: string }[];
  for (const r of rows) { cache.delete(r.cache_key); position = r.seq; } // deleting twice does no harm
  return rows.map((r) => r.cache_key);
}
userName(1); userName(2);
db.exec("UPDATE users SET name = upper(name) WHERE team_id = 7"); // an admin script that knows nothing about the cache
assert.equal(userName(1), "Ada Lovelace"); // stale until the relay has run
assert.deepEqual(relay(), ["user:1", "user:2"]);
assert.equal(userName(1), "ADA LOVELACE");

db.exec("BEGIN");
rename(1, "Nobody");
db.exec("ROLLBACK");
assert.deepEqual(relay(), []); // a change that never happened invalidates nothing
console.log("4. the change log caught the admin script, and ignored a rolled-back write");

reader.close();
db.close();
fs.rmSync(dir, { recursive: true });

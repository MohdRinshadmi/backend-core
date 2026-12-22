/**
 * A migration runner, and a rename without downtime. After each step, the versions that overlap
 * in a rolling deploy are run against the schema.
 * Run: npx tsx 04-databases/09-migrations/code/migrate.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

type Migration = { name: string; sql: string };
const checksum = (sql: string) => createHash("sha256").update(sql).digest("hex").slice(0, 12);

function migrate(db: DatabaseSync, files: Migration[]): string[] {
  db.exec("CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)");
  const ran: string[] = [];
  for (const m of [...files].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    db.exec("BEGIN IMMEDIATE"); // one runner at a time; in Postgres use an advisory lock
    try {
      const done = db.prepare("SELECT checksum FROM migrations WHERE name = ?").get(m.name) as { checksum: string } | undefined;
      if (done && done.checksum !== checksum(m.sql)) throw new Error(`${m.name} was edited after it was applied`);
      if (!done) {
        db.exec(m.sql);
        db.prepare("INSERT INTO migrations (name, checksum) VALUES (?, ?)").run(m.name, checksum(m.sql)); // same transaction
        ran.push(m.name);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return ran;
}

// ── Four versions of the application ────────────────────────────────────
type App = { write: (db: DatabaseSync, email: string) => number; read: (db: DatabaseSync, id: number) => string | null };
const insert = (columns: string[]) => (db: DatabaseSync, email: string) =>
  Number(db.prepare(`INSERT INTO users (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...columns.map(() => email)).lastInsertRowid);
const read = (column: string) => (db: DatabaseSync, id: number) =>
  (db.prepare(`SELECT "${column}" AS email FROM users WHERE id = ?`).get(id) as { email: string | null }).email;
const v1: App = { write: insert(["email"]), read: read("email") };
const v2: App = { write: insert(["email", "contact_email"]), read: read("email") };
const v3: App = { write: insert(["email", "contact_email"]), read: read("contact_email") };
const v4: App = { write: insert(["contact_email"]), read: read("contact_email") };

/** Every version must be able to read what every other running version wrote, and all the old rows. */
function worksTogether(db: DatabaseSync, versions: App[]) {
  for (const writer of versions) {
    const id = writer.write(db, "new@x.io");
    for (const reader of versions) assert.equal(reader.read(db, id), "new@x.io");
  }
  for (const reader of versions) assert.equal(reader.read(db, 1), "user1@x.io");
}

const files: Migration[] = [{ name: "001_users", sql: "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT)" }];
function freshDatabase(rows: number) {
  const db = new DatabaseSync(":memory:");
  migrate(db, files.slice(0, 1));
  db.exec("BEGIN");
  const add = db.prepare("INSERT INTO users (email) VALUES (?)");
  for (let i = 1; i <= rows; i++) add.run(`user${i}@x.io`);
  db.exec("COMMIT");
  return db;
}

// ── The direct way ──────────────────────────────────────────────────────
const hasty = freshDatabase(10);
hasty.exec("ALTER TABLE users RENAME COLUMN email TO contact_email");
assert.throws(() => worksTogether(hasty, [v1, v4]), /no column named email/);
console.log("direct rename: instances still running the old version fail\n");

// ── Expand and contract ─────────────────────────────────────────────────
const db = freshDatabase(23_000);
const step = (text: string, versions: App[]) => { worksTogether(db, versions); console.log("ok ", text); };

files.push({ name: "002_add_contact_email", sql: "ALTER TABLE users ADD COLUMN contact_email TEXT" });
assert.deepEqual(migrate(db, files), ["002_add_contact_email"]);
assert.deepEqual(migrate(db, files), []); // running again does nothing
step("1 add the column           v1 still running", [v1]);
step("2 write both, read old     v1 and v2 overlap", [v1, v2]);

// Reading the new column now would show old users without an address
assert.equal(v3.read(db, 1), null);

/** Short transactions, resumable: a repeated run finds only what is left. */
function backfill(size: number, maxBatches = Infinity): number {
  const { top } = db.prepare("SELECT max(id) AS top FROM users").get() as { top: number };
  const batch = db.prepare("UPDATE users SET contact_email = email WHERE id > ? AND id <= ? AND contact_email IS NULL");
  let changed = 0;
  for (let last = 0, n = 0; last < top && n < maxBatches; last += size, n++) changed += Number(batch.run(last, last + size).changes);
  return changed; // in production: pause here, and watch replication lag
}
const firstRun = backfill(5000, 3); // "someone stopped the job"
const secondRun = backfill(5000);
console.log(`ok  3 backfill                 ${firstRun} rows, interrupted, then ${secondRun} more`);
assert.equal(firstRun, 15_000);
assert.equal(backfill(5000), 0);
assert.deepEqual({ ...db.prepare("SELECT count(*) AS missing FROM users WHERE contact_email IS NULL").get() }, { missing: 0 });

step("4 read new, write both     v2 and v3 overlap", [v2, v3]);
step("5 stop writing the old     v3 and v4 overlap", [v3, v4]);
files.push({ name: "003_drop_email", sql: "ALTER TABLE users DROP COLUMN email" });
migrate(db, files);
step("6 drop the column          only v4 is running", [v4]);

// Editing an applied migration is noticed
files[1] = { ...files[1], sql: files[1].sql + " DEFAULT ''" };
assert.throws(() => migrate(db, files), /002_add_contact_email was edited/);
console.log("\nan edited migration was refused");

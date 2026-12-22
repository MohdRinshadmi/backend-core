/**
 * Idempotency keys backed by SQLite (built into Node 22.5+).
 * Run: npx tsx 01-http-fundamentals/16-idempotency/code/idempotency.ts
 */
import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec(`
  CREATE TABLE charges (id TEXT PRIMARY KEY, user_id INTEGER, amount INTEGER);
  CREATE TABLE idempotency (
    user_id INTEGER, key TEXT, body_hash TEXT, status INTEGER, response TEXT,
    PRIMARY KEY (user_id, key)
  );`);

type Reply = { status: number; body: unknown; replayed?: boolean };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function charge(userId: number, key: string, body: { amount: number }): Promise<Reply> {
  const hash = createHash("sha256").update(JSON.stringify(body)).digest("hex");

  // 1. Atomic claim. The primary key decides who wins.
  const claim = db.prepare("INSERT INTO idempotency (user_id, key, body_hash) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
    .run(userId, key, hash);

  if (claim.changes === 0) {
    const row = db.prepare("SELECT * FROM idempotency WHERE user_id = ? AND key = ?").get(userId, key) as any;
    if (row.body_hash !== hash) return { status: 422, body: { error: "key reused with a different body" } };
    if (row.status === null) return { status: 409, body: { error: "still in progress" } };
    return { status: row.status, body: JSON.parse(row.response), replayed: true };
  }

  await sleep(20); // the slow payment provider

  // 2. The charge and the stored response commit together.
  const reply = { status: 201, body: { id: randomUUID(), amount: body.amount } };
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO charges VALUES (?, ?, ?)").run(reply.body.id, userId, body.amount);
    db.prepare("UPDATE idempotency SET status = ?, response = ? WHERE user_id = ? AND key = ?")
      .run(reply.status, JSON.stringify(reply.body), userId, key);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return reply;
}

const key = randomUUID();
const burst = await Promise.all([1, 2, 3].map(() => charge(1, key, { amount: 5000 })));
console.log("3 simultaneous sends:", burst.map((r) => r.status));
assert.deepEqual(burst.map((r) => r.status).sort(), [201, 409, 409]);

const retry = await charge(1, key, { amount: 5000 });
assert.ok(retry.replayed);
assert.deepEqual(retry.body, burst.find((r) => r.status === 201)!.body);
assert.equal((await charge(1, key, { amount: 9999 })).status, 422);
assert.equal((await charge(2, key, { amount: 5000 })).status, 201); // another user, separate scope

const count = db.prepare("SELECT count(*) AS n FROM charges WHERE user_id = 1").get() as { n: number };
assert.equal(count.n, 1);
console.log("user 1 was charged exactly once despite 4 matching requests");

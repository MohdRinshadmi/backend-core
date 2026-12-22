/**
 * Refresh token rotation with reuse detection.
 * Run: npx tsx 02-authentication-authorization/05-refresh-tokens/code/rotation.ts
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";

type Row = { family: string; userId: number; expires: number; usedAt: number | null };
const rows = new Map<string, Row>(); // key: sha256(token)
const revoked = new Set<string>();
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const DAY = 86_400_000;

function issue(userId: number, family: string = randomUUID(), expires = Date.now() + 30 * DAY): string {
  const token = randomBytes(32).toString("base64url");
  rows.set(hash(token), { family, userId, expires, usedAt: null });
  return token;
}

function refresh(token: string): { access: string; refresh: string } {
  const row = rows.get(hash(token));
  if (!row || revoked.has(row.family) || Date.now() > row.expires) throw new Error("invalid_grant");
  if (row.usedAt !== null) {
    revoked.add(row.family); // a spent token came back: somebody holds a copy
    throw new Error("reuse_detected");
  }
  row.usedAt = Date.now(); // SQL: UPDATE … SET used_at = now() WHERE hash = $1 AND used_at IS NULL
  return { access: `access-for-${row.userId}`, refresh: issue(row.userId, row.family, row.expires) };
}

const r1 = issue(42);
const r2 = refresh(r1).refresh;
const r3 = refresh(r2).refresh;
const otherDevice = issue(42); // a separate login is a separate family

assert.throws(() => refresh(r1), /reuse_detected/); // the thief replays r1
assert.throws(() => refresh(r3), /invalid_grant/);  // the real user is logged out as well
assert.ok(refresh(otherDevice));                    // other devices are unaffected

// Client side: many callers, one refresh
let calls = 0;
let inFlight: Promise<string> | null = null;
const doRefresh = async () => { calls++; await new Promise((r) => setTimeout(r, 10)); return "new-token"; };
const getToken = () => (inFlight ??= doRefresh().finally(() => { inFlight = null; }));
await Promise.all(Array.from({ length: 10 }, getToken));
assert.equal(calls, 1);
console.log("rotation, theft detection, device isolation and single-flight refresh verified");

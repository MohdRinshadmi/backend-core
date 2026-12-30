/** Milestone M6: retries are harmless. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectInvalid, expectProblem, expectStatus, requireService, uniq } from "../../tools/acceptance-kit.ts";
import { appointmentsOf, book, dateIn, newPatient, newPractice, slots, tryBook } from "./helpers.ts";

before(() => requireService());
const setup = async () => {
  const [{ doctor }, patient] = await Promise.all([newPractice(), newPatient()]);
  return { doctorId: doctor.user.id, patient, free: await slots(doctor.user.id, dateIn(7)) };
};

describe("Idempotency-Key", () => {
  it("replays the stored response and books once", async () => {
    const { doctorId, patient, free } = await setup();
    const idempotencyKey = uniq("key");
    const first = await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey });
    expectStatus(first, 201);
    assert.equal(first.headers.get("idempotent-replayed"), null, "the first response is not a replay");
    const again = await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, first.body);
    assert.equal(again.headers.get("location"), first.headers.get("location"));
    assert.equal((await appointmentsOf(patient)).length, 1);
  });

  it("refuses a key that belongs to another request", async () => {
    const { doctorId, patient, free } = await setup();
    const idempotencyKey = uniq("key");
    expectStatus(await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey }), 201);
    expectProblem(await tryBook(patient, doctorId, free[1]!.starts_at, { idempotencyKey }), 422, "idempotency_key_reused");
    assert.equal((await appointmentsOf(patient)).length, 1);
  });

  it("creates one appointment from 20 parallel requests", async () => {
    const { doctorId, patient, free } = await setup();
    const idempotencyKey = uniq("key");
    const results = await burst(20, () => tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey }));
    const ids = new Set<string>();
    for (const r of results) {
      assert.equal(r.status, "fulfilled");
      if (r.value.status === 201) ids.add(r.value.body.id);
      else expectProblem(r.value, 409, "idempotency_request_in_progress"); // never slot_taken: that was our own booking
    }
    assert.equal(ids.size, 1);
    assert.equal((await appointmentsOf(patient)).length, 1);
  });

  it("belongs to one caller", async () => {
    const { doctorId, patient, free } = await setup();
    const stranger = await newPatient();
    const idempotencyKey = uniq("key");
    const mine = await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey });
    const theirs = await tryBook(stranger, doctorId, free[1]!.starts_at, { idempotencyKey });
    expectStatus(theirs, 201);
    assert.notEqual(theirs.body.id, mine.body.id);
  });

  it("does not remember failures, so the client can try again", async () => {
    const { doctorId, patient, free } = await setup();
    const rival = await newPatient();
    const theirs = await book(rival, doctorId, free[0]!.starts_at);
    const idempotencyKey = uniq("key");
    expectProblem(await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey }), 409, "slot_taken");
    expectStatus(await api.post(`/appointments/${theirs.id}/cancel`, { token: rival.token }), 200);
    expectStatus(await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey }), 201);
  });

  it("makes cancelling and moving repeatable", async () => {
    const { doctorId, patient, free } = await setup();
    const a = await book(patient, doctorId, free[0]!.starts_at);
    const moveKey = uniq("key");
    const move = () => api.post(`/appointments/${a.id}/reschedule`, { token: patient.token, idempotencyKey: moveKey, json: { starts_at: free[1]!.starts_at } });
    assert.deepEqual([await move(), await move()].map((r) => [r.status, r.body.starts_at]), [[200, free[1]!.starts_at], [200, free[1]!.starts_at]]);
    const cancelKey = uniq("key");
    const cancel = (idempotencyKey?: string) => api.post(`/appointments/${a.id}/cancel`, { token: patient.token, ...(idempotencyKey ? { idempotencyKey } : {}) });
    expectStatus(await cancel(cancelKey), 200);
    const replay = await cancel(cancelKey);
    expectStatus(replay, 200);
    assert.equal(replay.headers.get("idempotent-replayed"), "true");
    expectProblem(await cancel(), 409, "already_cancelled"); // without the key it is a new request
    expectProblem(await cancel(moveKey), 422, "idempotency_key_reused"); // the key of another operation
  });

  it("must have a sensible length", async () => {
    const { doctorId, patient, free } = await setup();
    expectInvalid(await tryBook(patient, doctorId, free[0]!.starts_at, { idempotencyKey: "k".repeat(256) }), "Idempotency-Key");
  });
});

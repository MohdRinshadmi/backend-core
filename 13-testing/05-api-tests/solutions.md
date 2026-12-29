# API Tests — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The validation code was the same in both versions. A test that passes on both still guards against a future regression.

**2.** The first version looks up the order by ID and never compares its owner with the caller.

**3.** The first request stores a promise for the result under the key before the slow insert. The second finds the key and awaits the same promise.

## B. Build

**4.** Check ownership as for `GET`. Delete and return 204 with no body. A second delete finds nothing and returns 404 (or 204, if you treat delete as idempotent: decide and test it).

**5.** Count bytes while reading the body and stop with 413 when over the limit. Test with `"x".repeat(20_000)` inside a JSON string.

**6.** A map from method and path pattern to a validator. The wrapper calls `fetch`, parses JSON, runs the validator and throws with the errors if it fails.

**7.** `UPDATE orders SET ..., version = version + 1 WHERE id = ? AND version = ?`. Zero rows changed → 409. Test: read, update with the version, then update again with the old version.

## C. Reason

**8.** Not in the main suite: it is slow, rate-limited and sometimes down, which makes tests flaky. Use a fake or stub server there, plus a few separate checks against the sandbox and contract tests for the API's shape.

**9.** Wrong or leaked fields, missing headers, wrong content types, wrong error formats, wrong data from the wrong user that still returns 200.

**10.** A safe subset, yes, as smoke tests: read-only checks and writes with a dedicated test account whose data is cleaned up. Never tests that create real orders, charges or emails for real customers.

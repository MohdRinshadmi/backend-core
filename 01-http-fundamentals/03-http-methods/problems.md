# HTTP Methods — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A method-aware router
Write `router.get(path, handler)`, `router.put(...)` and so on. It must answer 404 for an unknown path, 405 with a correct `Allow` for a known path with the wrong method, and handle HEAD and OPTIONS by itself.

**Hint:** store `Map<path, Map<method, handler>>` and match the path first.

## 2. JSON Merge Patch
Implement RFC 7396: nested objects merge, `null` deletes, arrays are replaced whole.

**Hint:** it is a short recursive function. Test it against the examples in the RFC.

## 3. JSON Patch
Support `add`, `remove`, `replace` and `test` with paths such as `/tags/0`. If any operation fails, none may apply.

**Hint:** work on a clone and swap it in at the end.

## 4. Retry wrapper
Write `request()` that retries network failures only for idempotent methods, or for POST when an `Idempotency-Key` header is present.

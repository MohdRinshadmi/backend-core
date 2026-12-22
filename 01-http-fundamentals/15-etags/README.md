# Topic 15 — ETags

> An ETag is a version label for a response. It lets a client ask "still this version?" instead of downloading again, and it prevents people overwriting each other's edits.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

An ETag is the **edition number on a textbook**.

**Reading:** you ask the shop, "I own the 7th edition. Is there a newer one?" If not, they say "you're up to date" (304) and you carry nothing home.

**Writing:** two editors correct the same chapter. Each sends changes marked "based on edition 7". The first is accepted and becomes edition 8. The second is returned: "you worked from an old edition; look at 8 first" (412). Nobody's work is silently lost.

## Use 1: cheap revalidation

```
GET /doc                         → 200, ETag: "v7", 48 KB
GET /doc, If-None-Match: "v7"    → 304, no body
```

You save bandwidth, not the round trip. If you compute the ETag by building and hashing the whole response, you do not save server work either. Deriving it from a version column or `updated_at` saves both.

## Use 2: optimistic concurrency

```
Alice: GET /doc → "v7"                 Bob: GET /doc → "v7"
Alice: PUT, If-Match: "v7" → 200, now "v8"
                                       Bob: PUT, If-Match: "v7" → 412 Precondition Failed
```

Without `If-Match`, Bob silently erases Alice's change. That is the **lost update** problem. Bob should now reload, merge and retry. Return `428 Precondition Required` to insist that clients send the header.

## Strong and weak

- `"abc"` — **strong**: byte-for-byte identical. Required for `Range` requests and `If-Match`.
- `W/"abc"` — **weak**: equivalent for the user, though the bytes may differ, for example in compression or a timestamp.

`If-None-Match` compares weakly, so `W/"abc"` matches `"abc"`.

`Last-Modified` with `If-Modified-Since` is the older alternative. It has one-second resolution and misses changes within the same second. Send both if you can; `If-None-Match` wins when both are present.

## In production

- The check and the write must be **one atomic step**. Compare-then-update in application code has a race:

```sql
UPDATE docs SET body = $1, version = version + 1 WHERE id = $2 AND version = $3;
-- 0 rows updated → someone else got there first → 412
```

- A `304` must carry the same `ETag` and `Cache-Control` the `200` would have had.
- ETags built from file inode numbers differ between servers and defeat caching behind a load balancer. Hash the content or use a version number.
- Unique per-user ETags can be abused to track people. Do not do this.

## Common mistakes

- Leaving out the quotes. They are part of the syntax.
- Sending a body with `304`.
- Including a timestamp or request ID in the hashed body, so the tag changes every time.

## Advantages and disadvantages

**Advantages**

- Saves bandwidth when nothing has changed.
- Prevents lost updates without holding locks.
- Exact, while `Last-Modified` is limited to whole seconds.

**Disadvantages**

- Still costs a round trip for each check.
- Hashing the full response costs CPU if you have no version number.

## When to use it, and when not

**Use it when**

- Responses requested again and again that change unpredictably.
- Resources that several people can edit.

**Avoid it when**

- Hashed static assets: they never change, so never need checking.
- Responses unique to each request.

## Interview questions

**ETag or `max-age`?** Both. `max-age` avoids requests while fresh; the ETag makes the request after that cheap.

**Optimistic or pessimistic locking?** Optimistic (versions) when conflicts are rare, because nobody waits. Pessimistic (`SELECT … FOR UPDATE`) when conflicts are common and retries are costly.

## Exercises

1. Run the code, then change it to derive the ETag from `version` only. What have you saved?
2. What should `If-None-Match: *` on a `PUT` do?

<details><summary>Answers</summary>

1. Serialising and hashing the body on every request.
2. Create only if nothing exists there yet; otherwise 412. It is a safe "insert if absent".
</details>

## Summary

An ETag names a version of a response. `If-None-Match` on a GET returns 304 when nothing has changed. `If-Match` on a write returns 412 when somebody else changed it first. Build it from a version number if you can, and make the check and write one atomic step.

## Quiz

1. Which header goes with a conditional GET?
2. Which status says "use your copy"?
3. Which header protects an update?
4. Which status says "your version is outdated"?
5. What does `W/` mean?

<details><summary>Quiz answers</summary>

1. `If-None-Match`.
2. 304.
3. `If-Match`.
4. 412.
5. Weak: equivalent in meaning, not byte for byte.

</details>

## Runnable code

- [code/etag-server.ts](code/etag-server.ts): Conditional GET with 304, and optimistic locking with If-Match, 412 and 428

---

← [Caching Headers](../14-caching-headers/) · [Idempotency](../16-idempotency/) →

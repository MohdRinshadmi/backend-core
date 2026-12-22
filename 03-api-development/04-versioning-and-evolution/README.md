# Topic 04 — Versioning and Evolution

> The best versioning strategy is rarely needing a new version. Learn which changes are safe before choosing where to put the number.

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

An API is like a **wall socket**. Millions of devices depend on its exact shape.

- Adding a second socket beside it is easy (a new endpoint or field).
- Moving one hole by 2 mm breaks every device (renaming a field).
- A new socket standard means both types for many years, and adapters (versions and translation layers).

So sockets hardly ever change. Treat your API the same way: think carefully before publishing a shape, then add rather than alter.

## Safe or breaking?

| Safe (additive) | Breaking |
|---|---|
| New endpoint | Removing or renaming a field |
| New **optional** request field | Making an optional field required |
| New response field | Changing a type (`"42"` to `42`) |
| Accepting more values | Accepting fewer values |
| | New enum value in a response, if clients switch on it |
| | Changing defaults, ordering or error codes |

**Hyrum's Law:** with enough users, every observable behaviour will be depended on by somebody, whatever the documentation says.

Robust clients help: ignore unknown fields and handle unknown enum values with a default branch.

## Where to put the version

| Style | Example | For | Against |
|---|---|---|---|
| URL | `/v2/orders` | Obvious, easy to route and test | The whole API moves together |
| Header | `Accept: application/vnd.acme.v2+json` | Clean URLs | Hidden, harder to explore |
| Date | `Api-Version: 2026-01-31` | Small steps, pinned per account | Needs translation layers |

For most teams, use a **URL version and avoid reaching v2**. Stripe is the well-known example of date versions: the core always speaks the latest format, and a chain of small transformers downgrades responses for older clients.

## Expand, migrate, contract

Renaming `name` to `full_name` with no breakage:

```
1. Expand    return both fields, accept either
2. Migrate   move clients; measure who still reads `name`
3. Contract  remove it once usage reaches zero
```

The same pattern handles database schema changes (Module 04, Topic 09).

## Deprecating

```
Deprecation: @1767225600
Sunset: Wed, 30 Jun 2027 00:00:00 GMT
Link: <https://docs.example.com/migrate-v2>; rel="deprecation"
```

Nobody reads headers. Email the owners of keys still calling the old version, then run scheduled **brownouts**: short planned failures that reveal forgotten callers before the real shutdown.

## In production

- Log version and client identity per request. You cannot retire what you cannot measure.
- Compare OpenAPI files in CI and fail on breaking changes.
- Mobile apps cannot be force-updated. Expect old versions for years, and build a "please update" mechanism into the first release.

## Common mistakes

- Creating `/v2` for a change that could have been added to v1.
- Copying the whole codebase for a new version, and then fixing each bug twice.
- Announcing an end date and not keeping to it. Next time nobody will believe you.
- Removing a field because "nobody uses it", without measuring.

## Advantages and disadvantages

**Advantages**

- Clients can upgrade when it suits them.
- You can repair early design mistakes without breaking anyone.

**Disadvantages**

- Every supported version costs testing, documentation and security fixes.
- Old versions live far longer than planned.

## When to use it, and when not

**Use it when**

- Introduce a new version only for changes that cannot be made additively.

**Avoid it when**

- Adding optional fields or endpoints needs no version.
- When you control every client and deploy them together, change both at once.

## Interview questions

**A client breaks because you added a field. Whose fault is it?** Technically theirs. Practically, yours. Document that fields may be added, and announce changes.

**How do you run v1 and v2 without duplicating logic?** One core with thin adapters translating at the edge.

## Exercises

1. Classify: increase max page size; add `"refunded"` to `status`; return 422 where it was 400.
2. Plan splitting `address` (string) into structured fields.

<details><summary>Answers</summary>

1. Safe; risky, treat as breaking; breaking for clients that check the code.
2. Add `address_v2` as an object, keep writing the string, backfill, move clients, then drop it.
</details>

## Summary

Prefer additive changes, which need no version. For breaking ones, use expand–migrate–contract, or translate at the edge so that one core serves every version. Measure who uses what, announce early, rehearse with brownouts, and only then remove.

## Quiz

1. Is adding an optional response field breaking?
2. Is making an optional request field required breaking?
3. What are the three steps for renaming a field safely?
4. What is a brownout?
5. What does Hyrum's Law say?

<details><summary>Quiz answers</summary>

1. No, provided clients ignore unknown fields.
2. Yes.
3. Expand, migrate, contract.
4. A short, planned outage of an old version that reveals who still uses it.
5. With enough users, every observable behaviour will be relied on by someone.

</details>

## Runnable code

- [code/versions.ts](code/versions.ts): One core that always uses the latest format, with a chain of small transformers serving older clients

---

← [Pagination, Filtering and Sorting](../03-pagination-and-filtering/) · [OpenAPI](../05-openapi/) →

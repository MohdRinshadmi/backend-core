# Topic 03 — Pagination, Filtering and Sorting

> Never return an unbounded list. The method you choose decides whether page 10,000 takes a millisecond or a minute.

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

Reading a long **queue of people** in groups of twenty.

- **Offset**: "Skip the first 2,000 people and show me the next 20." Someone has to count 2,000 people each time. If three join at the front meanwhile, you meet three people again.
- **Cursor**: "Show me the 20 people standing behind Ada." You walk straight to Ada. It does not matter who joined at the front.

The cursor is faster and steadier. Its weakness: you cannot ask for "page 50" without knowing who stands there.

## Offset pagination

```sql
SELECT * FROM posts ORDER BY created_at DESC LIMIT 20 OFFSET 200000;
```

Easy, and allows jumping to a page. It has two faults:

1. **Slow when deep.** The database reads and discards 200,000 rows first.
2. **Unstable.** If a new post arrives while you read page 1, the last item of page 1 appears again on page 2.

Fine for small admin tables.

## Cursor (keyset) pagination

Remember the last row seen and continue from there:

```sql
SELECT * FROM posts
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 21;                               -- one extra row tells you whether there is more
-- needs: CREATE INDEX ON posts (created_at DESC, id DESC);
```

The index jumps straight to the position, so every page costs the same. New rows do not shift anything.

**The tiebreaker matters.** `created_at` is not unique. Without `id`, rows sharing a timestamp at a page boundary are skipped.

Encode the cursor as an opaque string, so you can change its contents later.

| | Offset | Cursor |
|---|---|---|
| Jump to page 50 | yes | no |
| Deep pages | slow | constant |
| Stable under inserts | no | yes |
| Use for | Back-office tables | Feeds, exports, public APIs |

## Filtering and sorting

```
GET /orders?status=open&created_after=2026-01-01&sort=-total&limit=50
```

- Whitelist sortable fields. Column names cannot be bound as SQL parameters, so passing them through is an injection hole.
- Every filter and sort combination you allow needs an index. Offer what you can support.
- Enforce a maximum `limit` on the server.
- A cursor is only valid for the sort order and filters that produced it. Store them in the cursor and reject mismatches.

## Total counts

`SELECT count(*)` on a large filtered table can cost more than the page itself. Return `has_more`, or an estimate, unless the user really needs the number.

## In production

- Set a default **and** a maximum limit. Clients will ask for a million rows if you allow it.
- Limit offset depth where you still use offsets. Crawlers do visit page 50,000.
- Treat the cursor as untrusted input: decode, check types, answer 400 if it is wrong.
- For full exports, offer a job that produces a file (202) rather than thousands of list calls.

## Common mistakes

- Sorting by a column with duplicates and no tiebreaker.
- Using `updated_at` as the cursor for a feed, so edited rows jump about.
- Checking the tenant on the first page and forgetting it in the cursor query.
- Fetching all rows and slicing them in application code.

## Advantages and disadvantages

**Advantages**

- **Cursor**: equal speed at any depth, and stable while data changes.
- **Offset**: simple, and allows jumping to any page.

**Disadvantages**

- **Cursor**: no page numbers, harder to sort by many columns.
- **Offset**: slow when deep; skips and repeats rows as data changes.

## When to use it, and when not

**Use it when**

- **Cursor**: feeds, public APIs, exports, infinite scrolling, large tables.
- **Offset**: small admin tables where people want page numbers.

**Avoid it when**

- Returning everything. Even "there are never more than 100" stops being true.
- Cursors, if users truly need to jump to page 37.

## Interview questions

**A feed shows duplicates while scrolling. Why?** Offset pagination with rows inserted at the top.

**How do you page backwards with a cursor?** Reverse the comparison and the order, take N, then reverse the result.

## Exercises

1. Run the benchmark and compare the two plans.
2. Sort by `rating`, which may be NULL. What breaks?

<details><summary>Answers</summary>

1. The offset cost grows with depth. The keyset cost does not.
2. Comparisons with NULL are never true, so those rows vanish. Use `COALESCE(rating, -1)` with a matching index.
</details>

## Summary

Every list needs a limit. Offset pagination counts and discards rows, so it slows with depth and shifts when data changes. Keyset pagination continues after the last row seen, using an index, and needs a unique tiebreaker. Allow only filters and sorts that you can index.

## Quiz

1. Why is a large `OFFSET` slow?
2. Why does a cursor need a tiebreaker such as `id`?
3. Why fetch `limit + 1` rows?
4. Can a column name be a SQL parameter?
5. Why make cursors opaque?

<details><summary>Quiz answers</summary>

1. The database reads and discards all the skipped rows.
2. Rows with equal sort values would be skipped or repeated.
3. To know whether there is another page.
4. No. Use an allow-list.
5. So their contents can change without breaking clients.

</details>

## Runnable code

- [code/keyset.ts](code/keyset.ts): Offset and keyset pagination on 300,000 rows: equal results, very different speed, and correct handling of ties

---

← [Errors and Validation](../02-errors-and-validation/) · [Versioning and Evolution](../04-versioning-and-evolution/) →

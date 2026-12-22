# Topic 09 — Keeping the Index in Sync

> The database is the truth and the index a copy. Copies get out of date, unless you do something about it.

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

The **price tags in a shop**.

The prices in the till's computer count (**database**). The tags on the shelves are copies (**index**).

If somebody changes a price in the computer and *then* wants to walk to the shelf, and the phone rings, the old tag stays for ever (**lost write**). So each change prints a slip that lies in a basket until the tag has been changed (**outbox**).

Two slips for the same article may be worked off in the wrong order. The employee therefore does not trust the slip, but **looks up the current price in the computer** and takes only newer versions.

When the whole shop gets new shelves, they are set up next door and filled, while the old shop continues to sell. Then the sign is turned round (**alias**). And once a week somebody walks through with a list and compares (**reconciliation**).

## The problem

```ts
await db.saveProduct(p);
await es.index({ index: "products", id: p.id, document: p });   // ← dies, timeout, cluster is busy
```

That is the dual write problem (Module 06, Topic 08). In the script the process dies at every 50th product: 20 of 1,000 can never be found, and **nobody notices**. An error in the search looks like "we do not have that".

## Three ways to find out about changes

| | Delay | Finds deletes? | Effort |
|---|---|---|---|
| **Polling** `WHERE updated_at > $last` | Minutes | **no** | Small |
| **Outbox** in the same transaction | Seconds | yes | Medium |
| **CDC**: reading the database's log (Debezium) | Below a second | yes | One more system |

Polling has another trap: transactions are not visible in the order of their timestamps. A slow one commits at 12:00:05 with `updated_at = 12:00:01`. If you asked at 12:00:03, you will never see it. So always ask again for the last few minutes.

Start with the outbox.

## "Something has changed" is enough

Do not write the new data into the outbox, only the **ID**. The worker reads the **current** row, and sends that:

```ts
const row = await db.read(line.productId);
await es.index({ index, id: row.id, version: row.version, version_type: "external", document: toDocument(row) });
```

This has three advantages:

1. Ten changes in a second may become one write.
2. It does not matter in which order the lines are worked off: each delivers the current state.
3. If the line is worked off twice, the result is the same.

It also helps when the document is put together from several tables. If a brand is renamed, write the IDs of all its products into the outbox.

## The version decides

Two workers can read and write alternately: A reads version 1, B reads version 2, B writes, **A writes**. Then the old state is in the index, for ever.

So send the version number of the row, with `version_type: "external"`. Elasticsearch then accepts only **higher** versions, and refuses others with 409. For you, this 409 is a success: something newer is there already.

**Deleting is a write too**, with a version. Otherwise a late change brings a deleted product back to life. Elasticsearch remembers the versions of deleted documents, but only for 60 seconds (`index.gc_deletes`). Whoever repeats jobs after hours needs longer, or keeps the row in the database with `deleted = true` and looks there.

The script makes 3,000 random changes, works in any order, and crashes more than 700 times. In the end: **0 differences**.

## Building anew without downtime

You need a new index when the mapping or analysis changes. And that happens more often than you think.

Applications never talk to `products-v1`, but to the **alias** `products`:

1. Create `products-v2` with the new mapping.
2. **From now on, write each change to both.**
3. Copy all rows in pages, with their version.
4. Compare the number and samples. Try out queries.
5. Switch the alias: one atomic request.
6. Keep v1 for a few days. Switching back takes a second.

Step 2 must come **before** step 3. In the script, only copying leaves 49 products out of date, because customers do not stop changing things. With "both, then copy", it is 0. Again the version takes care that a page read earlier does not overwrite a newer change.

Meanwhile the search always had the complete old index.

**Read from the database, not from the old index** (`_reindex`), if possible. Otherwise you copy its errors too, and fields that were never in it are missing.

For speed while filling: `refresh_interval: -1` and no replicas, and both back afterwards. Read from a replica of the database, and limit the speed.

## Trust is good

In spite of everything something gets lost: somebody tidies up by hand, an error in the mapping refuses a document, a backup is restored. So **compare regularly**:

- Often: number of documents on both sides, for each type.
- Nightly: ID and version of all rows in sorted pages, side by side. Differences go into the outbox as normal changes.

In the script, three differences are found in 5,000 products: one missing, one out of date, and one **ghost** that no longer exists in the database. One-sided comparisons overlook the ghosts.

## What the user sees

The index is always a little behind. Decide where that matters:

- After saving, show the object from the database, not from the search.
- **Load prices, stock and rights for the 20 hits from the database** before displaying. The search finds, the database answers.
- If a hit no longer exists there, leave it out.

## In production

- Measure the **delay**: age of the oldest line in the outbox, with an alarm. And the number of differences found at night.
- Distinguish errors: 429 from the cluster → later. 400 from the mapping → dead-letter queue, as repeating does not help (Module 09, Topic 04).
- Write in bulk: 500 IDs, one query, one `_bulk`.
- Make "rebuild the index" a command that anybody on the team can run. And do run it.

## Common mistakes

- Writing to the index within the database transaction. It may still be rolled back.
- Forgetting deletes.
- Building the new index under the old name: search with half the products for two hours.
- Sending data in the event and relying on its order.
- Treating a 409 as an error and repeating it for ever.

## Advantages and disadvantages

**Advantages**

- The index is right, even after crashes.
- A new mapping is routine rather than an adventure.
- The search server may fail without data being lost.

**Disadvantages**

- Outbox, worker, comparison and rebuild have to be built.
- Always a small delay.
- During a rebuild, twice the space.

## When to use it, and when not

**Use it when**

- Every copy of data in another system: search, cache, analysis, partners.

**Avoid it when**

- The search runs in the same database (Topic 07). Then all this disappears. A strong argument for it.

## Interview questions

**How do you keep Elasticsearch in step with Postgres?** An outbox with the IDs in the same transaction. A worker reads the current row and writes it with an external version. In addition, a nightly comparison that puts differences back into the outbox.

**How do you change a mapping without downtime?** New index, from then on write to both, copy everything with versions, check, switch the alias, and keep the old one for a while.

## Exercises

1. Why is it enough to have only the ID in the outbox?
2. You switch the alias after copying, but have not written to both. Which products are wrong?

<details><summary>Answers</summary>

1. The worker reads the current state. So order and repetition do not matter, and several changes become one.
2. All that were changed or deleted after their page had been copied.
</details>

## Summary

Write changes into an outbox in the same transaction, only with the ID. The worker reads the current row and sends it with its version, so that an older state never wins, and deleting is a write as well. For a new mapping, write to both indexes, copy, check and switch the alias. Compare both sides regularly, in both directions. And load what must be right from the database before displaying it.

## Quiz

1. What does polling by `updated_at` not find?
2. What does an external version do?
3. What does a 409 on writing mean here?
4. Why write to both *before* copying?
5. What is a ghost?

<details><summary>Quiz answers</summary>

1. Deleted rows, and those that were committed late.
2. The index only accepts a state that is newer than its own.
3. Something newer is already there. So everything is all right.
4. Otherwise changes to pages already copied are lost.
5. A document in the index whose row no longer exists in the database.

</details>

## Runnable code

- [code/sync.ts](code/sync.ts): Lost writes, wrong order, 3,000 random changes with hundreds of crashes, a rebuild while writing goes on, and a comparison that repairs

---

← [Elasticsearch](../08-elasticsearch/) · [Relevance and Semantic Search](../10-relevance-and-semantic-search/) →

# Keeping the Index in Sync — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why does an index get out of step with the database?
2. What is an outbox?
3. What is an alias in Elasticsearch?

## Intermediate

4. Why do you put only the ID into the outbox?
5. How do you protect yourself against changes in the wrong order?
6. How do you deal with deleted rows?

## Advanced

7. How do you rebuild an index without downtime?
8. Outbox or CDC?
9. How do you notice that index and database differ?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Two systems without a shared transaction: crashes, timeouts, wrong order, forgotten deletes.

**2.** A table in which each change is recorded in the same transaction. A worker passes it on.

**3.** A name that points to one or more indexes, and can be switched atomically.

**4.** The worker reads the current state. So repetitions, order and several changes in a row do no harm.

**5.** External versions: the index only accepts higher ones. The row's version grows with each change.

**6.** As a write with a version, and the row stays marked as deleted for a while, so that late changes do not bring it back.

**7.** Create a new one, write to both, copy from the database, check, switch the alias, keep the old one for going back.

**8.** The outbox is simple, and you decide what an event is. CDC needs no change in the code and also catches changes by hand, but is one more system and is tied to the tables.

**9.** Age of the oldest outbox line, number on both sides, and a regular comparison of IDs and versions in both directions, with an alarm.

</details>

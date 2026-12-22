# Transactions and ACID — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Without: 150, since 50 was taken and never arrived. With: 200. The half-done change vanished.

**2.** Durability.

**3.** No. Sequences are not rolled back, so that other transactions need not wait. Never rely on IDs without gaps.

## B. Build

**4.** `UPDATE … SET balance = balance - $1 WHERE id = $2 AND balance >= $1`, and roll back unless exactly one row changed.

**5.** Batches are far faster, since each commit waits for the disk. On a fast SSD the gap is often ten times or more.

**6.** A retry with the same ID hits the primary key and changes nothing. The unknown outcome becomes safe.

**7.** Use BEGIN at the first level and `SAVEPOINT sp_n` inside. An inner failure rolls back to its savepoint only.

## C. Reason

**8.** The email cannot be undone. Insert an outbox row in the transaction, and let a worker send it after commit.

**9.** Connections run out, and locks on those rows make others wait. The whole service looks frozen while the database is idle.

**10.** Yes. Each statement is its own transaction. It also locks a million rows until it finishes.

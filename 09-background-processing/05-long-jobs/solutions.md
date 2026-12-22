# Long Jobs — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The cursor moves only after the work. Whatever was not certainly done is done again.

**2.** With 1: at most one duplicate, but a write per person. With 20: up to 20 duplicates, and hardly any writes. With a key it is 0 in both cases.

**3.** Person 2 has already been served. By leaving, they move all others up by one. So person 6 is now in fifth place, and `OFFSET 5` starts after that.

## B. Build

**4.** "Anyone missed" is no longer 0, and the assertion fails. A crash after saving skips up to five people.

**5.** `SELECT max(id)` at the first start, store it in the job, and `AND id <= $max` in the query.

**6.** Store the position in the file with each checkpoint. On continuing, cut the file off there (`truncate`) and write on.

**7.** Rate from `done` and the time since the start, `(total - done) / rate`. Show it only after a minute, and rounded.

## C. Reason

**8.** In batches by ID with a checkpoint, a short transaction per batch, pauses when replicas fall behind, and the new code must get along with both forms (Module 04, Topic 09).

**9.** "Cancelled. 10,000 of 40,000 mails had already been sent." No claim that nothing happened.

**10.** After a crash, nothing happens for up to three hours, and then everything starts from the top, with all duplicates. A lease finds out *who* works, a checkpoint *how far* it is.

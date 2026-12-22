# Isolation Levels and Locking — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Two sold, and stock fell from 10 to 9.

**2.** Yes. The second update waits for the first, then works with the new value.

**3.** The two transactions change different rows, so neither version check fails.

## B. Build

**4.** Lock the user row with `FOR UPDATE`, count, then insert. Locking the devices is not enough, since the sixth row does not exist yet.

**5.** Lock both accounts first in ID order: `WHERE id IN (1, 2) ORDER BY id FOR UPDATE`.

**6.** Send the version as an ETag, require `If-Match`, update with `WHERE version = …`, and answer 412 if no row changed.

**7.** It takes SQLite's write lock before reading. The second transaction waits and then reads the new value.

## C. Reason

**8.** No. Both see no row. A unique constraint decides, with `ON CONFLICT` for the loser.

**9.** One row per seat and `SKIP LOCKED`, or an atomic decrement. With optimistic retries, nearly everybody would fail and try again.

**10.** No, that is how it works. Retry them. If the rate rises, make transactions shorter.

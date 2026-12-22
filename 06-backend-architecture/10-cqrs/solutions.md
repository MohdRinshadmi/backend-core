# CQRS — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The projection has not run yet. With the position, the query waits for it.

**2.** Query; command; query, despite POST; command.

**3.** Table and position change in one transaction. Either both have happened, or neither.

## B. Build

**4.** Extend the projection, set the position to 0, empty the table and play all events. Or build a second table and switch.

**5.** Its own table and its own position, reading `OrderPlaced`. It does not depend on the first one.

**6.** One file per command, and one per screen for queries. Shared parts are the aggregate and the repository, and only commands use these.

**7.** Write to `summary_v2` from position 0, let it catch up, compare samples, switch the queries, drop the old table.

## C. Reason

**8.** The copy is behind, and you sell what is no longer there. Check on the writing side, in the transaction.

**9.** Start with separate code and good SQL. The rest is effort without benefit at that size.

**10.** Look at the event and the code, correct the projection, and let it continue from there. Tell users meanwhile that the data is from 14:05.

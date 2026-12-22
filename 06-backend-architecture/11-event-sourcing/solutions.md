# Event Sourcing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Only the events up to that time are applied.

**2.** The event has happened. If a rule becomes stricter later, old streams could no longer be loaded.

**3.** `CustomerUpdated` and `FieldChanged`. They do not say what happened.

## B. Build

**4.** `decide` checks `balance === 0`, and refuses every command if `status === "closed"`. `evolve` only sets the status.

**5.** After appending, if `version % 100 === 0`, store state, version and the version of `evolve`. When loading, begin there. If `evolve` changes, ignore old snapshots.

**6.** Calculate the state from the given events, call `decide`, and compare the resulting events. No database is needed, and the tests read like examples.

**7.** A new projection from position 0. The data is all there, although nobody planned the report.

## C. Reason

**8.** Both try to write version 4, and the unique key refuses one. It loads again and decides on the new state.

**9.** An audit table filled by a trigger does that in one afternoon. Event sourcing would change the entire way of working.

**10.** If each person's data is encrypted with its own key, delete the key. Otherwise you must rewrite streams, which is why this should be planned from the start.

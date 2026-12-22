# Layers, Ports and Adapters — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Sort it

**1.** Transport; core; infrastructure; transport.

**2.** `pg` and `express`. `node:crypto` is debatable: harmless for hashing, but pass in random IDs so that tests can predict them.

**3.** `storeContract`. The same expectations check the fake and the SQLite version.

## B. Build

**4.** Read `process.argv[2]`, call `register({ email })`, print the result and set `process.exitCode`. The core does not change.

**5.** Add `countSince(date)` to the store and a `Clock`. The test uses a fixed clock and a memory store filled with 100 users.

**6.** The contract test for that adapter fails, before any other test misleads you.

**7.** A port `transaction<T>(fn: (stores: Stores) => Promise<T>): Promise<T>`. The adapter opens the transaction and hands over stores bound to it.

## C. Reason

**8.** Keep those at real borders and delete the others. An interface can be added in minutes when it is needed.

**9.** Hardly. Transactions, queries and guarantees differ. The real benefits are tests, clear rules and smaller changes, such as a new email provider.

**10.** The HTTP adapter. A worker handling the same use case might ignore it or log it.

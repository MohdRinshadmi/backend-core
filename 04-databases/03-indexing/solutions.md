# Indexing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Predict, then check

**1.** The first: yes. The second: no. The third: searches by country, then filters by age. The fourth: fully.

**2.** Rows of one customer are found, but not in `created_at` order. The plan shows `USE TEMP B-TREE`.

**3.** Compare the last line of output. Inserts with the indexes take clearly longer, because each must be placed in two more trees.

## B. Build

**4.** Compare the bare column: `created_at >= '2026-01-31' AND created_at < '2026-02-01'`.

**5.** `CREATE INDEX ON jobs (run_at) WHERE status = 'pending'`. It holds 200 entries rather than 50 million.

**6.** Rows still come out in order without a sort, but entries with other statuses are read and skipped along the way.

**7.** `(a)` is covered by the others, and `(a, b)` by `(a, b, c)`. Keep `UNIQUE (a)`, since it enforces a rule, and `(b)`.

## C. Reason

**8.** Each value matches a large share of rows, so a scan is cheaper.

**9.** `orders.customer_id` has no index. The foreign key check scans all orders for each deleted customer.

**10.** New keys land all over the tree, so pages must be fetched from disk and split. Time-ordered keys always go to the end.

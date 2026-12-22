# Pagination, Filtering and Sorting — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Measure

**1.** Offset takes far longer than at depth 0. Keyset stays the same.

**2.** It becomes slow as well, since the database must scan and sort everything. The index is what makes it fast.

**3.** The last five posts of page 2 again, because everything moved down by five.

## B. Build

**4.** Encode `{ s: "newest", v: [created_at, id] }`. On decode, return 400 if `s` differs from the requested sort.

**5.** Reverse the comparison to `>` and the order to ascending, take the limit, then reverse the rows in code.

**6.** Map accepted names to SQL fragments. Bind `status` as a parameter after checking it against the known values.

**7.** The cursor comes from the client and can be altered. Wrong types should give a 400, not a database error.

## C. Reason

**8.** With `<`, the remaining 9.99 products are skipped. With `<=`, they repeat. Add `id`.

**9.** Rarely. Nobody goes to page 48,211. Show "10,000+" from a limited count, and provide better filters.

**10.** Not if the query always filters by tenant as well. The cursor must set only the position, never the permission.

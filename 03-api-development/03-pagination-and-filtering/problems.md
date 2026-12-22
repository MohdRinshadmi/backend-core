# Pagination, Filtering and Sorting — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Mixed sort directions
Support `ORDER BY price ASC, created_at DESC, id ASC`. A row comparison no longer works.

**Hint:** expand it to `price > p OR (price = p AND (created_at < c OR (created_at = c AND id > i)))`, then check the query plan.

## 2. Export everything
Stream 10 million rows through a cursor API as NDJSON, using constant memory, and let it resume after an interruption.

## 3. Stable view
Guarantee that a user paging through results sees the list as it was when they started.

**Hint:** put an upper limit such as `created_at <= started_at` in the cursor. What about edited or deleted rows?

## 4. Filter language
Design `?filter=` supporting and, or, comparison and lists. Parse it into a tree, then produce parameterised SQL. Limit depth and size.

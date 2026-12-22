# Pagination, Filtering and Sorting — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Measure

1. Run `code/keyset.ts`. How do the two methods behave at depth 290,000?
2. Remove the index. What happens to keyset?
3. A user is on page 2 (offset 20) when five new posts arrive. What do they see on page 3?

## B. Build

4. Put the sort order in the cursor, and refuse mismatches.
5. Add "previous page".
6. Support `?status=open&sort=-created_at` safely.
7. Why does the code decode the cursor and check that it holds integers?

## C. Reason

8. You sort by `price`, and many products cost 9.99. The cursor holds only the price. What breaks?
9. A dashboard shows "Page 1 of 48,211". Is that worth the cost?
10. A cursor contains the last row's ID. Can a user read another tenant's data by editing it?

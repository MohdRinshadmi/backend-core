# Query Plans and Optimization — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Plan diary
Take five real queries. For each, guess the plan, read it, change one thing and note before and after.

## 2. Top-N per group
Find the three newest comments for each of 1,000 posts in three ways: one query per post, a window function, and a lateral join. Compare on a million comments.

## 3. Make the planner wrong
Create correlated columns (city and country) so the estimate is off by 100 times. Then fix it with extended statistics.

**Hint:** needs Postgres. Compare `rows=` with the actual number.

## 4. Slow query report
Wrap your database client so that it records every query's fingerprint, count and total time, and prints the ten most expensive.

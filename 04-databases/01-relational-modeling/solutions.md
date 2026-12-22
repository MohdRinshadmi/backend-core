# Relational Modeling — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Spot the problem

**1.** A fourth course needs a new column, and "who takes Maths?" must search three columns. Use `enrolments(student_id, course_id)`.

**2.** Third: the city depends on the customer, not on the order. It is right if it means "city at the time of the order", such as a delivery address.

**3.** With a NULL price the check is NULL, which counts as passed. Add `NOT NULL`.

## B. Build

**4.** The two composite foreign keys share `screen_id`. The showing and the seat must therefore belong to the same screen.

**5.** The unique index is partial: it covers only rows that are not cancelled.

**6.**

```sql
CREATE UNIQUE INDEX ON addresses (user_id) WHERE is_default;
```

**7.**

```sql
-- comments(id, post_id, parent_id REFERENCES comments(id), body)
WITH RECURSIVE thread AS (
  SELECT *, 0 AS depth FROM comments WHERE id = $1
  UNION ALL
  SELECT c.*, t.depth + 1 FROM comments c JOIN thread t ON c.parent_id = t.id
) SELECT * FROM thread;
```

## C. Reason

**8.** `CREATE UNIQUE INDEX ON users (lower(email)) WHERE deleted_at IS NULL`.

**9.** Count first. If it is measurably slow, store `like_count`, change it in the same transaction as the like, and run a job that corrects drift.

**10.** The database cannot check it. Use two nullable foreign keys with `CHECK (num_nonnulls(post_id, photo_id) = 1)`, or one shared parent table.

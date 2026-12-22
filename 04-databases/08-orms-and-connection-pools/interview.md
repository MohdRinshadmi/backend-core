# ORMs, N+1 and Connection Pools — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an ORM?
2. What is a connection pool?
3. What is the N+1 problem?

## Intermediate

4. How do you detect N+1?
5. How large should a pool be?
6. What does PgBouncer do?

## Advanced

7. All endpoints time out, and the database CPU is at 5%. What is going on?
8. What breaks with transaction pooling?
9. When would you drop the ORM?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A library that maps tables to objects and generates SQL.

**2.** A set of open connections that requests borrow and return.

**3.** Running one query for a list and then one for each element.

**4.** By counting queries per request in logs, traces and tests.

**5.** Small: start near twice the database cores in total, divided over all instances, and measure.

**6.** It shares a few database connections among many clients.

**7.** Probably pool exhaustion. Look for leaks, outside calls while holding a connection, and nested acquisition.

**8.** Anything tied to a session: `SET`, `LISTEN/NOTIFY`, session advisory locks, temporary tables, and named prepared statements in older versions.

**9.** For reports, bulk work, locking clauses and queries whose plan you need to control. Both can live side by side.

</details>

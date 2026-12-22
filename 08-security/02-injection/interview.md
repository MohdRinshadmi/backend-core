# Injection — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is SQL injection?
2. How do you prevent it?
3. Give an example of an attack.

## Intermediate

4. How do you handle column names for sorting?
5. What is blind SQL injection?
6. Does injection exist in MongoDB?

## Advanced

7. Why is filtering the input not enough?
8. How do you limit the damage if an injection exists after all?
9. How do you search a large old code base for it?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Input from outside is inserted into an SQL text and changes its meaning.

**2.** Query parameters for all values, a fixed list for names.

**3.** `' OR 1=1 --` in a login form: the condition becomes true for everyone.

**4.** Map the value from the request to your own column names through a list, and refuse everything else.

**5.** There is no visible output. The attacker asks yes/no questions and reads the answer from the content, the status or the response time.

**6.** Yes: objects with operators such as `$ne` or `$gt` in place of a text, and JavaScript in `$where`. Check types.

**7.** Filters know only known patterns, vary by context and database, and hit real names. Separating command and data needs no list of bad things.

**8.** Role with few rights, separate databases, a limit on returned rows, monitoring of unusual queries, and passwords only as a strong hash.

**9.** Static analysis (CodeQL, Semgrep) for paths from request to query, then a text search for `raw` and assembled strings, and dynamic tests with sqlmap on a test system that belongs to you.

</details>

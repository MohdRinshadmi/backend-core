# CQRS — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does CQRS mean?
2. What is a command?
3. What is a read model?

## Intermediate

4. Is CQRS possible with one database?
5. How do you handle the delay?
6. How does a projection stay correct after a crash?

## Advanced

7. How do you change a read model with 100 million rows?
8. When is CQRS harmful?
9. How do you enforce a rule such as "unique email" when commands work on events?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Separate models for changing and for reading data.

**2.** A request to change something, which can be refused.

**3.** Data prepared for a certain screen or query.

**4.** Yes. Separate code, or additional tables and views, are the most common form.

**5.** Wait for the position of one's own change, show it in the interface at once, or read from the writing side.

**6.** Its position is stored in the same transaction as the data.

**7.** Build a new version beside it from the events, let it catch up, compare, switch.

**8.** If the domain is simple. Then you have twice the code and delays, and nothing in return.

**9.** With a small table with a unique constraint on the writing side, changed in the same transaction. Never with the read model.

</details>

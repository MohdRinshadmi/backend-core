# Unit Tests — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a unit test?
2. What is arrange, act, assert?
3. What are boundary values?

## Intermediate

4. How do you test code that uses the current time or randomness?
5. What are table-driven (parameterized) tests?
6. What makes code easy to unit-test?

## Advanced

7. What is test-driven development, and when does it help?
8. How do you keep a large unit test suite from becoming a burden?
9. What is the "unit" in a unit test?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A fast, isolated test of one piece of logic, with no real I/O.

**2.** Set up inputs, make one call, check the observable result.

**3.** Inputs at and around the edges of valid ranges: empty, zero, one, the limit, limit plus one, negative, huge, missing.

**4.** Make them inputs or inject a clock and random source. Use fake timers when you cannot change the code. Test both sides of each boundary.

**5.** One test body run over a table of inputs and expected outputs, each reported as its own test.

**6.** Pure functions, dependencies passed in, I/O at the edges, small functions with one job.

**7.** Write a failing test, the minimum code to pass, then refactor. It helps for logic with clear rules and for bug fixes. It is less useful for exploration.

**8.** Test behavior through public interfaces, keep tests fast and deterministic, delete redundant tests, and use tables instead of copies.

**9.** A unit of behavior, not necessarily one function or class. A small group of classes tested together through their public interface is fine (the "classical" school), as long as there is no slow or shared I/O.

</details>

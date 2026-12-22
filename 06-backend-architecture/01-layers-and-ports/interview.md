# Layers, Ports and Adapters — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why divide code into layers?
2. What is dependency injection?
3. What belongs in a controller?

## Intermediate

4. Explain ports and adapters.
5. How do you test code that uses a database?
6. Folders by layer or by feature?

## Advanced

7. How do you handle transactions without leaking SQL into the core?
8. What is the cost of a clean architecture?
9. How would you introduce this into an old codebase?

---

## Answer sketches

<details><summary>Show</summary>

**1.** So that rules, transport and storage can be understood, tested and changed separately.

**2.** Giving a function or object what it needs from outside, instead of letting it create it.

**3.** Reading input, calling a use case, and translating the result into a response.

**4.** The core defines interfaces. Adapters connect them to real tools or to inputs. The core never imports an adapter.

**5.** Rules with an in-memory fake, the SQL adapter against a real database, and both with the same contract tests.

**6.** By feature first, since changes usually concern one feature.

**7.** With a unit-of-work port that takes a function and provides stores bound to one transaction.

**8.** Mapping code, more files and more steps to follow. It pays off only when there are rules worth protecting.

**9.** One use case at a time, where changes happen often: tests around it, rules pulled out, then a port for the worst dependency.

</details>

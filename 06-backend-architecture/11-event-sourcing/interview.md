# Event Sourcing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is event sourcing?
2. How do you get the current state?
3. Can events be changed?

## Intermediate

4. How do you prevent conflicting changes?
5. What are snapshots for?
6. Why does event sourcing need projections?

## Advanced

7. How do you handle changed event formats?
8. How do you reconcile event sourcing with the right to deletion?
9. When would you advise against it?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Storing all changes as events, and calculating the current state from them.

**2.** By applying the events of a stream one after another.

**3.** No. Corrections are new events.

**4.** With the expected version when appending, secured by a unique key on stream and version.

**5.** Long streams load faster. They are a cache, not the truth.

**6.** Events can only be read by stream. Searching and lists need prepared tables.

**7.** Optional fields with defaults, translation when loading, and new types for real breaks. Stored events remain untouched.

**8.** Personal data outside the events, or encrypted with a key per person that can be deleted.

**9.** For simple data, small teams without experience, or if only an audit log is needed. It cannot easily be reversed.

</details>

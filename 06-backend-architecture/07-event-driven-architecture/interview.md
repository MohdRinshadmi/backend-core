# Event-Driven Architecture — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is event-driven architecture?
2. What is the difference between a command and an event?
3. What is publish/subscribe?

## Intermediate

4. Notification or state transfer?
5. Choreography or orchestration?
6. How do you deal with events in the wrong order?

## Advanced

7. How do you test an event-driven system?
8. How do you find out why something did not happen?
9. How do you remove personal data from stored events?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Parts of a system announce what has happened, and others react, without calling each other directly.

**2.** A command asks for something and has one receiver. An event reports a fact and may have many.

**3.** Publishers send to a topic, and every subscriber receives a copy.

**4.** A notification holds an ID and causes callbacks. State transfer holds the data and makes receivers independent.

**5.** Choreography for loose side effects, orchestration for longer processes that can fail.

**6.** Key for the same partition, a sequence number, and ignoring what is older.

**7.** Receivers alone with recorded events, contract tests for formats, random repeats and orders, and a few tests of the whole process.

**8.** Trace IDs through all events, a stored history per subject, lag and dead letters per receiver.

**9.** Keep it out and reference it, or encrypt it per person and delete the key (crypto-shredding).

</details>

# Event Sourcing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/event-store.ts`. How is the balance at an earlier time calculated?
2. Why must `evolve` not check whether the balance is sufficient?
3. Which event names are poor: `CustomerUpdated`, `SubscriptionPaused`, `FieldChanged`, `PriceReduced`?

## B. Build

4. Add `AccountClosed`: only with a balance of zero, and nothing is possible afterwards.
5. Add a snapshot every 100 events.
6. Write `given(events).when(command).then(events)` for tests.
7. Build a report "deposits per month" for the past three years.

## C. Reason

8. Two people withdraw at the same time. Both read version 3. What happens?
9. The boss says, "We need to see who changed what. So let's use event sourcing." Your answer?
10. A customer demands deletion of their data. Their name is in 400 events. What now?

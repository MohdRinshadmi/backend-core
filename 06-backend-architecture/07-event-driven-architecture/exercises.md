# Event-Driven Architecture — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Rewrite as events: `SendWelcomeMail`, `UpdateStock`, `UserTableChanged`.
2. Run `code/events.ts`. What did the order service have to change for the loyalty programme?
3. Notification or state transfer: the event should say only that a medical report is available?

## B. Build

4. Make a receiver ignore older events.
5. Field `price` (pounds, decimal) becomes `price_minor` (pence). How do you proceed?
6. Write a test that a receiver can cope with repeats and wrong order.
7. Describe `OrderPlaced` for a catalogue.

## C. Reason

8. After placing an order, the user opens "My orders" and it is empty. Why, and what do you do?
9. The sender gets ten times the load since events were introduced. How?
10. A process has seven steps over five services, and nobody can explain it any more. What do you propose?

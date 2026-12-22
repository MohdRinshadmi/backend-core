# Event-Driven Architecture — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `UserRegistered`; `ItemsReserved` or `GoodsReceived`; `EmailAddressChanged`, or whatever really happened.

**2.** Nothing. The new receiver subscribed to the existing event.

**3.** Notification. The contents are private, so each receiver must fetch them with its own permission.

## B. Build

**4.** Store the last `sequence` per subject, and update only if the new one is larger. The cheat sheet shows it in one SQL statement.

**5.** Publish both fields for a while, move receivers, then remove the old one. Or write a translator that turns version 1 into version 2 at the receiver's entrance.

**6.** Deliver the same events in random order, some twice, and compare the final state with the one from orderly delivery. Do it a hundred times.

**7.** Meaning: the customer has ordered with obligation to pay. When: after the order was saved. Key: order ID. Contains: customer ID, items, total. Receivers: billing, email, statistics.

## C. Reason

**8.** The list is a copy that has not caught up. Read from the order service itself, or show the new order in the interface at once.

**9.** The events hold only IDs, and all receivers call back at the same moment. Put the needed data into the event.

**10.** An orchestrator that writes down the process in one place and knows its state. Pure side effects can stay as reactions.

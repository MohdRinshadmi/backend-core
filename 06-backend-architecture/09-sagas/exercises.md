# Sagas — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/saga.ts`. In which order are the compensations run when delivery is refused?
2. Name a compensation for: hotel reservation; loyalty points credited; text message sent.
3. What would happen in the script after a crash if the state were kept only in memory?

## B. Build

4. Add a time limit: after 24 hours, the saga goes back.
5. Add a step after the pivot that must succeed, such as "write invoice".
6. Make `refund` safe if the charge never arrived.
7. Test the saga against crashes at every point.

## C. Reason

8. During the saga, another customer sees "0 left", although the first order then fails. Is this a bug?
9. Would you rather authorise the card first and capture the money later?
10. Your saga always calls the same two services, both owned by your team. What do you consider?

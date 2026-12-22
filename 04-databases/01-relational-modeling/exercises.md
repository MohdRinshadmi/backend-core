# Relational Modeling — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Spot the problem

1. `students(id, name, course1, course2, course3)`. What goes wrong?
2. `orders(id, customer_id, customer_city)`. Which normal form does this break, and when might it still be right?
3. `CHECK (price > 0)` exists, yet rows without a price appear. Why?

## B. Build

4. Run `code/booking.ts`. Which constraint stops a booking for a seat in the wrong screen?
5. In the script, why can a cancelled seat be sold again?
6. Model a user with many addresses and at most one default.
7. Model comments that can reply to other comments, and load a whole thread.

## C. Reason

8. Users can be soft-deleted, and an email must be reusable afterwards. How?
9. A post shows its number of likes on every page. Count each time, or store it?
10. Why not let a foreign key point "to either a post or a photo"?

# Domain-Driven Design — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Recognise

1. Entity or value object: address on an envelope; bank account; GPS position; passport?
2. What is wrong with `order.setStatus(3)`?
3. In a library system, what does "book" mean to the catalogue and to lending?

## B. Build

4. Run `code/aggregate.ts`. How many ways are there to change an order's lines?
5. Add the rule "an order contains each SKU only once; adding it again raises the quantity".
6. Write `DateRange` with `overlaps(other)`.
7. Model an order so that `trackingNumber` can be read only after dispatch, checked by the compiler.

## C. Reason

8. `Customer` contains all its orders as one aggregate. What happens with a large customer?
9. "A customer may have at most ten open orders" concerns many orders. How do you enforce it?
10. A supplier's API calls a product `ART_NR_2`, with prices as text. Where does that end?

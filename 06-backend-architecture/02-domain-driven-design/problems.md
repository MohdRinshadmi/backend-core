# Domain-Driven Design — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Event storming
Take a business you know: a restaurant, a garage, a school. Write 30 events in the past tense, order them in time, and mark where the language changes. Draw the contexts.

## 2. Aggregate under load
Design the seats of a concert with 20,000 places and the rule "at most six per person". Compare one aggregate per concert, per block and per seat.

**Hint:** which rule needs which border, and how many collisions are there in the first minute?

## 3. Old system
Wrap a legacy table with names like `KDNR` and status codes 1–9 in an anti-corruption layer. Nothing outside may know the codes. What do you do with an unknown code?

## 4. Types instead of checks
Rewrite one module so that at least three runtime checks are replaced by types. Which checks must remain, and where?

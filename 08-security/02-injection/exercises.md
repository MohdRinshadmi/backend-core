# Injection — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/injection.ts`. Write down the complete SQL that is produced by the UNION attack.
2. Why does the blind attack not need more than 36 questions per letter? How could it manage with about 6?
3. Why does the search for `o'brien@example.com` fail, and what does that have to do with security?

## B. Build

4. Write `updateFields(table, id, values)` which is safe even though the field names come from the request.
5. Write a filter for products: name, highest price, category, all optional. With parameters, without assembling values.
6. Write a template tag `` sql`...${value}` `` that produces text and parameters.
7. Create a thumbnail with an external program, safely, for any file name.

## C. Reason

8. "We use an ORM, so we cannot have SQL injection." Is that right?
9. A library for access offers `escape(value)`. Why are parameters still better?
10. You find an injection in a live system. In which order do you act?

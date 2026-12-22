# Versioning and Evolution — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Classify

1. Safe or breaking: max page size from 100 to 200; from 100 to 50; `price` from `"9.99"` to `9.99`; new optional `?lang=`; `404` becomes `410`.
2. You fix a bug: `total` was wrong by the tax amount. Is that breaking?
3. A client crashes because a new field appeared. What should the documentation have said?

## B. Build

4. Run `code/versions.ts`. Add a version `2026-09-01` in which `customer` becomes an object `{ id }` in place of `customer_id`.
5. Where do you record which versions are in use?
6. Reject unknown versions helpfully.
7. Pin each API key to the version of its first call. Why is that kind to users?

## C. Reason

8. Plan the split of `address` (a string) into structured fields.
9. You own a mobile app with users on three-year-old versions. How does that affect your API?
10. Usage of v1 is 0.1%. Can you remove it?

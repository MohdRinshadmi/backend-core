# Dangerous Input — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/input.ts`. By how much does the time grow from 18 to 21 letters? Why?
2. Why does `prefixOnly` let the file with the salaries through?
3. Why does `isAdmin` appear on an object that was created only *after* the merge?

## B. Build

4. Write an upload route: random name, limit on size, check of the real type (Module 01, Topic 09).
5. Write `setPath(obj, "a.b.c", value)` without prototype pollution.
6. Replace three regular expressions in your code, or in the cheat sheet, by versions with only one way to match, and measure both.
7. Unpack a ZIP file or TAR file safely: names, total size, number of entries.

## C. Reason

8. "We have a rate limit of 10 requests per second, so ReDoS is no danger." Is that right?
9. A customer wants to enter their own regular expressions as filters. How do you make that possible?
10. Where is the right place for the check: proxy, controller or domain?

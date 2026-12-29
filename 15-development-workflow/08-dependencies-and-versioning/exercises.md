# Dependencies and Versioning — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/versions.ts`. Why does tinyqueue never reach 0.4.0 with `^0.3.1`?
2. Why does the resolver nest colorlib 3.2.0 inside cli-table rather than put it at the top?
3. Why is `2.0.1-rc.1` rejected by `^2.0.0-beta.1`?

## B. Build

4. Add `<`, `<=`, `>` and hyphen ranges (`1.2.3 - 2.3.4`) to the matcher.
5. Add a lockfile to part 2: write it on the first install, and make later installs use it unless the range no longer matches.
6. Compute "majors behind" next to libyears for each dependency.
7. Write a function that, given a set of ranges for one package and the available versions, returns the minimum number of copies needed.

## C. Reason

8. A library pins its dependency to `1.4.2` exactly. What happens to its users?
9. A minor update of a dependency broke production. Was semver wrong, and what protects you next time?
10. Should Renovate automerge major updates?

# Threat Modeling — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/threat-model.ts`. Which flow does not cross a boundary, and which question is nevertheless worth asking there?
2. Assign a STRIDE letter: (a) a user changes the price in the request, (b) a log contains passwords, (c) an endpoint without pagination, (d) a user calls an admin route.
3. Why does the attack in part 4 of the script fail with `leastPrivilege` alone, although the bug in the query is still there?

## B. Build

4. Draw your current project with trust boundaries. At most ten parts.
5. Write down ten threats for it, with likelihood and impact.
6. Add a fourth layer to the script: an answer may contain only the fields `name` and `price` from known products.
7. Write one automatic test for the worst threat from exercise 5.

## C. Reason

8. "Our service is only reachable in the internal network, so it needs no login." Answer this.
9. A colleague wants to accept a risk of 9, because the release is tomorrow. What do you do?
10. Which threats remain even if your code has no bug at all?

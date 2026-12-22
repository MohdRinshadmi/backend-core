# Authentication vs Authorization — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Classify

1. Authentication or authorization: entering a PIN; "only managers can approve"; scanning a fingerprint; "you can edit only your own posts"; showing a ticket with no name on it.
2. 401 or 403: token expired; logged in as a viewer and pressing delete; no token; account suspended.
3. A password plus a security question: is that two-factor?

## B. Build

4. Run `code/idor.ts`. Follow how the attacker reads another account's invoices. Which single line fixes it?
5. Add `PATCH /invoices/:id` to the safe version. What do you have to check?
6. Write a test helper that calls every route as the wrong user.
7. Make the server refuse to start if a route has no policy.

## C. Reason

8. The frontend hides the Delete button from viewers. The API does not check. Describe the attack.
9. When is 404 better than 403?
10. A token says `role: admin` and lives 12 hours. The user is demoted. What happens?

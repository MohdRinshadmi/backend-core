# OpenID Connect — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Open Google's discovery document. Find the signing algorithms and the JWKS address.
2. Open the JWKS twice, a few weeks apart. What changes?
3. Which parameter asks the provider for a fresh login?

## B. Build

4. Run `code/id-token.ts`. Explain why the token made for another app is refused, though Google-like signing is perfect.
5. Add a check that a company login belongs to the expected domain.
6. Create the `identities` table, and write `findOrCreate`.
7. Let a signed-in user link a second provider.

## C. Reason

8. A user signed up with a password; later "Sign in with X" brings the same email. What do you do?
9. A developer sends the ID token as a Bearer token to their API. What is wrong?
10. The provider is down. What can your users still do?

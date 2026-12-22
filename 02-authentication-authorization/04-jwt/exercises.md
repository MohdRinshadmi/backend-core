# JSON Web Tokens — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script and paste the token into a base64 decoder, one part at a time. What can you read?
2. Do not paste real tokens into websites. Why?
3. What is wrong with `exp: Date.now() + 600`?

## B. Build

4. Comment out the algorithm check in `verify`. Which assertion fails first?
5. Write a vulnerable verifier that trusts `header.alg`, and forge an admin token.
6. Publish the public keys as a JWKS.
7. Add `jti` and a denylist.

## C. Reason

8. Why is `exp` checked after the signature and not before?
9. The payments API accepts any token from your issuer, without checking `aud`. What is the attack?
10. Your token contains 200 permissions. What problems arise?

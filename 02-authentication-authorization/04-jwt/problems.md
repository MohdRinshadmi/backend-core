# JSON Web Tokens — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. JWKS client
Fetch and cache public keys. Refetch when a `kid` is unknown, at most once a minute. Keep working from the cache if the auth server is down.

## 2. Attack kit
Write a test suite of at least ten bad tokens (none, confusion, wrong `aud`, expired, future `nbf`, missing `exp`, huge, two dots only, and so on). Run it against two real libraries.

## 3. Rotation with no failures
Two processes, one issuing and one verifying with a cached JWKS. Rotate the key under constant traffic with zero rejected requests.

## 4. Signed download links
Create URLs valid for five minutes for exactly one file, with no database. Then explain how you would make one single-use.

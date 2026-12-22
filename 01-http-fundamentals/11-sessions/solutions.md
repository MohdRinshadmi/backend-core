# Sessions — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The one that uses the pre-login ID after login and gets 401.

**2.** The SHA-256 of each ID with user and expiries. No: the cookie must contain the original, which cannot be recovered from the hash.

**3.** The ID has 256 random bits, so guessing is hopeless. Passwords are guessable.

## B. Build

**4.** Keep `userId → Set<hash>`. On the call, delete each hash from the store, then the set.

**5.** Store `createdAt`, `lastSeen` and the user agent in the session. Show them, and let the user delete one through a separate public ID, never the session ID.

**6.**

```ts
if (s.idleUntil - now < IDLE - 60_000) s.idleUntil = now + IDLE;
```

**7.** Delete on access, as the code does, plus a timer that removes expired rows, with an index on the expiry column in SQL.

## C. Reason

**8.** Sessions live in each server's memory, so a request to the other server finds nothing. Use a shared store.

**9.** Revoke every other session and refresh token. Otherwise the attacker's existing session continues.

**10.** Nobody who needs authentication: fail closed. Public pages can still work. Run Redis with a replica and failover.

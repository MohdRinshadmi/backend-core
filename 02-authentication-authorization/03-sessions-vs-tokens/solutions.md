# Sessions vs Tokens — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose

**1.** Session; short access token with a device-bound refresh token; short JWTs or mTLS; OAuth 2.

**2.** About 72 KB, though HTTP/2 header compression reduces repeats on one connection. A session ID would be about 3 KB.

**3.** Partly. Mobile apps can use cookies. The real point is that browsers give `HttpOnly` cookies protection that nothing else has.

## B. Build

**4.** After the user is fired, the session fails immediately, while the token still works and still says `admin`.

**5.** Compare `claims.iat` with the stored time for that user, and refuse older tokens. It is one small lookup, easy to cache for a few seconds.

**6.** Session lookup at the edge, then `sign({ sub, exp: now + 60 })` in an internal header. Services check only the signature. Strip that header from incoming outside requests.

**7.** Bind it to a key the client holds, with DPoP or mTLS, so each request also proves possession.

## C. Reason

**8.** A session system with bigger cookies. It may still make sense if only sensitive services check the list.

**9.** The attacker can act as any user on all 12. With asymmetric keys, services hold only the public key and have nothing to leak.

**10.** Until the cached role is refreshed. Sessions are only "live" if you read live data. Store the user ID and load the role.

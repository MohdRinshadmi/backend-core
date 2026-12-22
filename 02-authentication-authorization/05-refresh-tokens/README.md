# Topic 05 — Refresh Tokens

> Short-lived access tokens limit damage. Long-lived refresh tokens stop users having to log in every ten minutes. Rotation makes theft of the long-lived one detectable.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A **gym**. At reception you get a day pass (access token) that opens every door until tonight. You also have a membership card (refresh token), which you show only at reception, to get tomorrow's pass.

Lose the day pass: harm for one day at most. The membership card is more valuable, so with **rotation** reception swaps it for a new card on each visit. If someone appears with an *old* card, reception knows a copy exists and cancels the membership until you come in person.

## How it works

```
Login                 → access (10 min) + refresh (30 days)
Call API              → access token
Access token expired  → POST /token with refresh → NEW access + NEW refresh; the old refresh dies
```

| | Access token | Refresh token |
|---|---|---|
| Sent to | Every API | Only the auth server |
| Lifetime | Minutes | Days to weeks |
| Format | Often JWT | Opaque random string, stored **hashed** |
| Revocable | Not really | Yes |

The lookup you avoided on every API call now happens once every ten minutes.

## Rotation and reuse detection

Every refresh token works **once**. All tokens descended from one login form a *family*.

```
login → R1 ─use→ R2 ─use→ R3
thief copied R1 and uses it → R1 was already used → someone has a copy → revoke the whole family
```

You cannot tell whether the thief or the user presented the old token, so you end both. The user logs in again and the thief is locked out.

## The concurrency trap

A web app with two tabs, or a client firing several requests at once, may refresh twice with the same token. Strict detection then logs out an innocent user. Solutions:

- On the client, share one in-flight refresh promise ("single flight").
- On the server, allow a grace period of a few seconds in which reuse returns the same successor instead of triggering revocation.

## In production

- In browsers, keep it in an `HttpOnly; Secure; SameSite=Strict` cookie with `Path=/auth/refresh`.
- On mobile, use Keychain or Keystore.
- Set an absolute family lifetime so sessions end eventually.
- Revoke families on password change, and show users a device list with "log out".
- Stronger still: bind tokens to a client key with **DPoP** or mTLS, so a copy is useless elsewhere.

## Common mistakes

- Storing refresh tokens in plain text. Treat them like passwords. A fast hash is fine because they are long random strings.
- Sending the refresh token on every API call.
- Rotating without reuse detection, which gives the cost without the benefit.

## Advantages and disadvantages

**Advantages**

- Short access tokens without constant logins.
- Theft can be detected, and revocation works.
- The sensitive token travels rarely and to one place only.

**Disadvantages**

- More state, more endpoints and more race conditions.
- Clients must handle expiry, retry and simultaneous refreshes.

## When to use it, and when not

**Use it when**

- Mobile apps, single-page apps and OAuth clients that need long logins.

**Avoid it when**

- A classic website with server sessions: the session already does this job.
- Service-to-service calls: request a new token with client credentials.

## Interview questions

**Why not simply use a long-lived access token?** It goes to every service, is verified without a lookup, and cannot be revoked.

**What if the response to a refresh is lost?** The client still holds the old token, which is now used. Without a grace period it looks like theft. This is the idempotency problem from Module 01.

## Exercises

1. Trace the code for: user refreshes twice, then the thief uses the first token.
2. Write a client wrapper where ten parallel 401s cause one refresh.

<details><summary>Answers</summary>

1. The first token is marked used, so the family is revoked, and the user's current token stops working too.
2. `refreshing ??= doRefresh().finally(() => (refreshing = null)); await refreshing;`
</details>

## Summary

An access token lives for minutes and goes to every API. A refresh token lives for days, goes only to the auth server, and is stored hashed. Rotate it on each use; if a used one appears again, revoke the whole family. Make clients refresh once at a time, and give the server a short grace period.

## Quiz

1. Where is a refresh token sent?
2. What is rotation?
3. What does a reused token indicate?
4. What is a token family?
5. How should the server store them?

<details><summary>Quiz answers</summary>

1. Only to the authorization server.
2. Each use returns a new refresh token and ends the old one.
3. Someone else has a copy.
4. All refresh tokens that descend from one login.
5. Hashed.

</details>

## Runnable code

- [code/rotation.ts](code/rotation.ts): Rotation, theft detection by family, isolation between devices, and a client that refreshes once for many callers

---

← [JSON Web Tokens](../04-jwt/) · [OAuth 2](../06-oauth2/) →

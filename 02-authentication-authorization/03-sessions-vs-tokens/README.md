# Topic 03 — Sessions vs Tokens

> Both answer "who is this request from?". A session ID is a key to data the server holds. A self-contained token carries the data itself.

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

**Session: a coat-check number.** The desk looks it up each time. If you lose it, they cancel it at once. But every desk needs access to the same book.

**Token: a printed festival wristband** saying "VIP, valid until midnight", with a hologram that is hard to fake. Any guard at any gate can check it alone, without phoning the office. But if you are thrown out at 8 pm, the wristband still says midnight.

## Compared

| | Server session | Self-contained token (JWT) |
|---|---|---|
| Server lookup | Every request | None, only a signature check |
| Revoke now | Delete the row | Hard: wait for expiry or keep a denylist |
| Size | ~40 bytes | Often 500+ bytes, on every request |
| Data freshness | Always current | Frozen at issue time |
| Across services | Needs the shared store | Any service with the public key can verify |
| Secret to protect | The store | The signing key: if it leaks, every user can be forged |

## The trade in one sentence

Tokens swap **instant revocation** for **no shared lookup**. Most web apps never needed to make that trade, because a Redis lookup takes under a millisecond.

Adding a denylist check on each request brings the lookup back, and you end up with a more complicated session.

## Which one?

```
One web app, own frontend            → session cookie
Mobile app, own API                  → opaque or short JWT access token + refresh token
Many internal services               → short-lived JWT, verified locally
Third parties acting for your users  → OAuth 2 (Topic 06)
Server to server                     → Topic 10
```

A common large-scale hybrid: the browser holds a session cookie, the gateway exchanges it for a JWT that lives a few minutes, and internal services verify that locally. This is close to the **backend for frontend (BFF)** pattern.

## Where browsers should keep tokens

| Place | Read by XSS | Sent by CSRF |
|---|---|---|
| `localStorage` | yes | no |
| JS memory | harder, lost on refresh | no |
| `HttpOnly` cookie | no | yes, unless `SameSite` or a CSRF token |

`HttpOnly` cookies win. CSRF has reliable defences. Once a token is stolen through XSS, the attacker can use it from anywhere.

## In production

- **Write down the revocation time** for each credential: "a removed user loses access within N minutes". It settles most arguments about token lifetime.
- **Plan for the dependency.** With sessions, the store going down logs everyone out, so run it with a replica and failover. With JWTs, an unreachable auth server blocks only new logins and refreshes.
- **Show users their active sessions** with device and last-used time, and let them end any of them. With JWTs this list is the refresh tokens.
- **Log authentication events** (login, refresh, logout, revocation) with a session or token ID, never the secret itself.

## Common mistakes

- Choosing JWTs "because they scale" at 50 requests per second.
- Week-long access tokens with no way to revoke them.
- Believing a token removes the need for authorization checks.

## Advantages and disadvantages

**Advantages**

- **Sessions**: instant revocation, small cookies, always current data.
- **Tokens**: no shared store, easy to verify in many services and languages.

**Disadvantages**

- **Sessions**: a lookup on each request, and a store that must stay up.
- **Tokens**: hard to revoke, larger, outdated contents, and a signing key that can forge anyone.

## When to use it, and when not

**Use it when**

- **Sessions**: your own website and your own backend.
- **Tokens**: several services, mobile clients, third parties, short lifetimes.

**Avoid it when**

- **Sessions**: calls between services that share no store.
- **Tokens**: long-lived logins that must be revocable at once.

## Interview questions

**How do you log out a JWT user?** Delete it on the client, revoke the refresh token, and accept that the access token works until it expires. Keep that window to minutes. For emergencies, keep a small denylist or a per-user "tokens issued before X are invalid" time.

**Are sessions stateful and therefore unscalable?** The state is in a shared store, so app servers scale freely. The store itself partitions easily by session ID.

## Exercises

1. A bank app, a news site and an internal microservice mesh: pick an approach for each.
2. An access token lives 24 hours. A fired employee keeps access all day. Give two fixes.

<details><summary>Answers</summary>

1. Session with short idle timeout; session or long-lived cookie; short JWTs or mTLS.
2. Shorten it to 5–15 minutes with refresh tokens, or add a `tokens_valid_after` check for sensitive operations.
</details>

## Summary

A session ID points to server data: simple and revocable. A self-contained token carries signed data: verifiable anywhere, hard to recall. Use sessions for ordinary web apps and short tokens with refresh for distributed systems. In browsers, keep either one in an `HttpOnly` cookie.

## Quiz

1. Which one can be revoked instantly?
2. What does a service need to verify a signed token?
3. Where should a browser keep either of them?
4. What does a denylist for tokens bring back?
5. How does one reduce the damage of a stolen token?

<details><summary>Quiz answers</summary>

1. A session.
2. The issuer's public key (or shared secret).
3. In an `HttpOnly` cookie.
4. The lookup that tokens were meant to avoid.
5. A short lifetime.

</details>

## Runnable code

- [code/compare.ts](code/compare.ts): The same user fired and demoted under sessions, plain tokens, and tokens with a validAfter check

---

← [Password Hashing](../02-password-hashing/) · [JSON Web Tokens](../04-jwt/) →

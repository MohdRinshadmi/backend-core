# Topic 11 — Sessions

> A session is server-side memory about a user. The browser holds only a random key to it.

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

A session is a **hotel stay**. At check-in you show your passport once (login). Reception gives you a key card with a random code, and keeps the details in its own system: name, room, check-out date.

- The card says nothing about you. The details are behind the desk.
- Lose it, and reception cancels that code immediately (revocation).
- It stops working at check-out, even if you have used it every day (absolute timeout).
- Every new guest gets a **new** code (no session fixation).

## How it works

```
1. POST /login (correct password)
2. Server: id = 256 random bits;  store[id] = { userId: 42, expires }
3. Set-Cookie: sid=<id>
4. Later request → Cookie: sid=<id> → store lookup → user 42
5. Logout → delete store[id]. The cookie is now worthless.
```

The ID has no meaning, so there is nothing to decode. Its security is its unpredictability: use a cryptographic random source, never `Math.random()` or a counter.

## Where to keep the store

| Store | Survives restart | Works with many servers | Verdict |
|---|---|---|---|
| Process memory | no | no | Demos only |
| Redis | if persisted | yes | The usual choice: fast, built-in expiry |
| SQL database | yes | yes | Fine for moderate traffic |
| Signed/encrypted cookie | yes | yes | No lookup, but hard to revoke, 4 KB cap |

**Sticky sessions** (the load balancer pins a user to one server) make in-memory stores appear to work. Every deploy or crash then logs those users out. Use a shared store.

## Three attacks and their defences

- **Session fixation.** The attacker plants a known ID before login and uses it after you log in. Defence: issue a **new ID at login** and at every privilege change.
- **Hijacking.** The ID is stolen. Defence: `HttpOnly`, `Secure`, short lifetimes, and re-authentication for sensitive actions.
- **Store theft.** Someone reads your Redis. Defence: store `sha256(id)`, so leaked rows cannot be used as cookies.

## Expiry

Use both limits:

- **Idle timeout**: expires after a period without activity; extended on use.
- **Absolute timeout**: expires a fixed time after login, whatever happens, so a stolen session cannot be kept alive for ever.

## In production

- Refresh the idle timer at most every minute or so, not on every request, to avoid a write per read.
- Keep an index of user → sessions, so "log out everywhere" and password changes can revoke them all.
- If the session store is down, nobody is logged in. Treat it as critical infrastructure.

## Common mistakes

- Keeping the same ID after login.
- "Logging out" by clearing only the cookie. A copied ID still works.
- Caching user roles in the session and never refreshing them after a demotion.

## Advantages and disadvantages

**Advantages**

- Instant revocation: delete the row and the user is out.
- Nothing sensitive in the browser, and the cookie stays small.
- The data can be changed at any moment.

**Disadvantages**

- A store lookup on every request.
- The store must be shared, available and fast. If it is down, so are logins.

## When to use it, and when not

**Use it when**

- Websites with a login, especially with a single backend.
- Anything that must be revocable at once: banking, admin tools, health records.

**Avoid it when**

- Service-to-service calls.
- APIs for third parties, where OAuth tokens fit better.

## Interview questions

**Sessions or JWTs?** Sessions: instant revocation, one lookup per request. JWTs: no lookup, hard to revoke early. For a normal web app, sessions are the simpler and safer default. Module 02 compares them in detail.

**How do sessions fit with statelessness?** The *application servers* stay stateless because the state lives in a shared store.

## Exercises

1. In the code, remove the `regenerate` step and describe the attack it opens.
2. Add a "log out other devices" route.

<details><summary>Answers</summary>

1. Fixation: log in using an ID the attacker already knows, and both of you share the session.
2. Keep `userId → Set<hash>`; delete all except the current one.
</details>

## Summary

After login the server creates a random ID, stores the user's data under it, and sends the ID in a cookie. Each request looks it up. Issue a new ID at login, use idle and absolute timeouts, store only the hash, and delete the server record on logout. Keep it in a shared store such as Redis.

## Quiz

1. What does the browser hold in a session design?
2. When must the ID change?
3. What are the two timeouts?
4. Why not keep sessions in process memory?
5. What must logout do besides clearing the cookie?

<details><summary>Quiz answers</summary>

1. Only a random ID.
2. At login and at any privilege change.
3. Idle and absolute.
4. They vanish on restart and are not shared between servers.
5. Delete the session on the server.

</details>

## Runnable code

- [code/session-server.ts](code/session-server.ts): Sessions with fixation defence, hashed IDs, idle and absolute expiry, and real logout

---

← [Cookies](../10-cookies/) · [Keep-Alive](../12-keep-alive/) →

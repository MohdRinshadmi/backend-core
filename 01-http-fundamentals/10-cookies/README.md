# Topic 10 — Cookies

> A cookie is a small string the server asks the browser to keep and send back on every matching request. It is how memory is added to stateless HTTP.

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

A cookie is a **cloakroom ticket**. You hand over your coat and receive a ticket with a number. The attendant forgets your face at once, but each time you show the ticket, they find your coat.

- The ticket itself is worthless paper; the coat stays behind the counter (the session, Topic 11).
- Whoever holds the ticket gets the coat, so do not let anyone copy it (`HttpOnly`, `Secure`).
- It is valid only at this cloakroom (`Domain`, `Path`) and only tonight (`Max-Age`).

## How it works

```
Server →  Set-Cookie: sid=abc123; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=86400
Browser → Cookie: sid=abc123          on every later request that matches
```

The browser sends back only `name=value`. The attributes are instructions to the browser and are never returned.

| Attribute | Effect | Leave it out and… |
|---|---|---|
| `HttpOnly` | JavaScript cannot read it | XSS can steal the session |
| `Secure` | HTTPS only | It may leak over plain HTTP |
| `SameSite=Strict` | Never sent from another site | |
| `SameSite=Lax` | Sent on top-level GET navigation only | Most browsers now default to this |
| `SameSite=None` | Always sent; requires `Secure` | |
| `Max-Age` / `Expires` | Lifetime | It becomes a session cookie |
| `Domain` | Also sent to subdomains | Only the exact host gets it (safer) |
| `Path` | URL prefix it applies to | Derived from the request path |

**Name prefixes** let the browser enforce the rules. `__Host-sid` is only accepted with `Secure`, `Path=/` and no `Domain`, so a compromised subdomain cannot overwrite it.

## Signing

A user can edit their own cookies. If the value means something, sign it:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";
const SECRET = process.env.COOKIE_SECRET ?? "dev-only";

const mac = (v: string) => createHmac("sha256", SECRET).update(v).digest("base64url");
export const sign = (v: string) => `${v}.${mac(v)}`;
export function unsign(signed: string): string | null {
  const i = signed.lastIndexOf(".");
  if (i < 0) return null;
  const value = signed.slice(0, i);
  const a = Buffer.from(signed.slice(i + 1)), b = Buffer.from(mac(value));
  return a.length === b.length && timingSafeEqual(a, b) ? value : null;
}
```

Signing stops **tampering**, not **reading**. Encrypt the value if the content is private.

## In production

- Limits are about 4 KB per cookie and a few dozen per domain. Every cookie travels on every request, so store an ID and keep the data on the server.
- Serve static assets from a cookieless domain or CDN.
- To delete a cookie, set it again with `Max-Age=0` and the **same** `Path` and `Domain`.
- Browsers increasingly block or partition third-party cookies. Do not build logins that need them.
- Non-essential cookies need user consent under laws such as the GDPR and ePrivacy rules.

## Common mistakes

- Auth cookies without `HttpOnly`, `Secure` and `SameSite`.
- Storing `role=admin` in an unsigned cookie.
- Setting `Domain=example.com` by habit, which hands the cookie to every subdomain.

## Advantages and disadvantages

**Advantages**

- Automatic: the browser stores and sends them with no client code.
- `HttpOnly` keeps them away from JavaScript, which no other browser storage offers.

**Disadvantages**

- Sent automatically, which is what makes CSRF possible.
- Small (about 4 KB) and added to every request.
- A browser feature. Mobile apps and APIs usually prefer an `Authorization` header.

## When to use it, and when not

**Use it when**

- Login sessions for websites.
- Small preferences the server needs on the first page load, such as language.

**Avoid it when**

- For data only JavaScript needs, use `localStorage` or IndexedDB.
- For public APIs used by other programs, use tokens.
- For anything large or secret, store it on the server.

## Interview questions

**Cookie or `localStorage` for a session token?** An `HttpOnly` cookie. Any script on the page can read `localStorage`. Cookies need CSRF protection in return; `SameSite` provides most of it.

**Why is `SameSite=Lax` not complete CSRF protection?** It still allows top-level GETs, so a GET that changes state is exposed. It also trusts sibling subdomains, which count as the same *site*.

## Exercises

1. Why does a cookie set by `app.example.com` with no `Domain` not reach `api.example.com`?
2. Users report that logout does not work. The code sends `Set-Cookie: sid=; Max-Age=0`. The cookie was set with `Path=/app`. What is wrong?

<details><summary>Answers</summary>

1. Without `Domain` it is host-only.
2. The path differs, so the original cookie is untouched. Use `Path=/app`. Also delete the session on the server.
</details>

## Summary

A server sends `Set-Cookie`; the browser stores the value and returns it in `Cookie` on matching requests. Attributes control who can read it, where it goes and how long it lives. A login cookie needs `HttpOnly`, `Secure` and `SameSite`. Users can edit their cookies, so sign values you rely on, or store only a random ID.

## Quiz

1. Which attribute hides a cookie from JavaScript?
2. Which attribute is required with `SameSite=None`?
3. Does the browser send attributes back to the server?
4. How do you delete a cookie?
5. Does signing a cookie hide its value?

<details><summary>Quiz answers</summary>

1. `HttpOnly`.
2. `Secure`.
3. No, only `name=value`.
4. Set it again with `Max-Age=0` and the same `Path` and `Domain`.
5. No. It only reveals tampering.

</details>

## Runnable code

- [code/cookies.ts](code/cookies.ts): Serialising, parsing and signing cookies, and how tampering is detected

---

← [MIME Types](../09-mime-types/) · [Sessions](../11-sessions/) →

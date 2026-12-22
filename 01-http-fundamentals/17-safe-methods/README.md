# Topic 17 — Safe Methods

> A safe method is read-only from the client's point of view: GET, HEAD, OPTIONS and TRACE. Anyone may call one at any time without asking.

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

In a shop, **looking** is safe. Anyone may look at the shelves as often as they like, and the shop does not change. **Buying** is not safe.

Now imagine a shop where looking at a certain shelf buys the item. Every curious visitor, every child and every inspector would purchase things by accident. That shop is a website with `GET /delete?id=5`, and the curious visitors are crawlers, link previews and prefetchers.

## Why the web depends on it

Software calls safe URLs without a human deciding to:

- Browsers prefetch links and restore tabs.
- Search engines crawl every `<a href>`.
- Chat apps fetch a URL to build a preview.
- Email scanners open links to check for malware.
- Proxies retry after a dropped connection.

If `GET /posts/5/delete` works, one of them will eventually delete post 5. This has happened: in 2005, Google Web Accelerator prefetched links in web apps and triggered their "delete" links.

## Safe, idempotent, cacheable

```
safe ⊂ idempotent

GET HEAD OPTIONS   safe, therefore idempotent
PUT DELETE         idempotent, not safe
POST PATCH         neither
```

Every safe method is idempotent: if nothing changes once, nothing changes twice. The reverse is false.

## What counts as a change?

Safe does not mean "no bytes are written". Access logs, metrics, view counters and cache fills are fine, because the client did not **request** them and is not responsible for them.

| On a GET | Acceptable? |
|---|---|
| Write an access log, fill a cache | yes |
| Count a page view | yes |
| Mark a message as read | risky: a preview bot will "read" it |
| Log out | no: `<img src="/logout">` logs people out |
| Confirm an email address | common, but scanners click links; show a button that POSTs |
| Delete or purchase | never |

## Security: the CSRF link

A page on another site can make your browser send a GET with a simple image tag, and `SameSite=Lax` cookies are still sent on top-level GET navigation. Keeping GET safe removes a whole class of attack. POST, PUT, PATCH and DELETE then need CSRF protection (Module 08).

## Code

```ts
import http from "node:http";
const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

// Cheap guard: unsafe requests must come from our own origin
function originAllowed(req: http.IncomingMessage, self: string): boolean {
  if (SAFE.has(req.method!)) return true;
  const origin = req.headers.origin;
  return origin === undefined || origin === self;   // non-browser clients send no Origin
}

// Route reads to a replica and writes to the primary, based only on the method
const pool = (method: string) => (SAFE.has(method) ? "replica" : "primary");
```

## In production

- Safe requests can go to read replicas, be cached, be retried and be served during a read-only maintenance mode.
- Single-use links (magic login, unsubscribe) should land on a page whose button sends a POST.
- Support HEAD wherever you support GET. Link checkers use it.

## Common mistakes

- `GET /logout` and `GET /unsubscribe` that act at once.
- A GET that creates something "only if it is missing", such as a cart or an API key.
- Using POST for a plain search, which gives up caching, retries and shareable links. Do so only if the query is too large or too private for a URL.

## Advantages and disadvantages

**Advantages**

- Crawlers, prefetching, previews, caches and retries work without harm.
- Reads can go to replicas and keep working during maintenance.

**Disadvantages**

- It is a promise made by you. HTTP does not check it.
- Links in emails can only send GET, so one-click actions need an extra step.

## When to use it, and when not

**Use it when**

- Any operation that only reads: GET, or HEAD when you only need the headers.

**Avoid it when**

- Anything the user would be surprised to have happen from opening a link: logout, delete, buy, confirm.

## Interview questions

**Can a GET write to the database?** Yes, for side effects the user did not ask for, such as analytics. It must not perform the action the user would be held responsible for.

**Is a POST that only reads safe?** In effect, perhaps, but not by its method. Intermediaries cannot know, so they will not cache or retry it.

## Exercises

1. Review an app you use. Find a GET that changes something and describe how to exploit it.
2. Password-reset links are consumed by a corporate email scanner before users click. Fix the flow.

<details><summary>Answers</summary>

1. Open-ended. Logout links and one-click unsubscribe are good places to look.
2. GET shows the form and does not consume the token. The POST with the new password does.
</details>

## Summary

Safe methods (GET, HEAD, OPTIONS, TRACE) ask for no change. Software calls them freely, so a GET that changes state will be triggered by accident or by an attacker. Every safe method is idempotent, but PUT and DELETE are idempotent without being safe. Logging and counters are acceptable side effects.

## Quiz

1. Which common methods are safe?
2. Is every idempotent method safe?
3. May a GET write to an access log?
4. Why is `GET /logout` bad?
5. What should a confirmation link in an email do?

<details><summary>Quiz answers</summary>

1. GET, HEAD and OPTIONS.
2. No. PUT and DELETE are not.
3. Yes. The client did not ask for it and is not responsible.
4. Any page can trigger it, for example with an image tag.
5. Open a page whose button sends a POST.

</details>

## Runnable code

- [code/crawler.ts](code/crawler.ts): A harmless crawler visits two versions of the same blog and deletes every post in the one with unsafe GETs

## Module 01 checkpoint

You should now be able to explain, without notes:

1. What happens on the wire between a URL and a rendered page.
2. Which status code fits any given outcome, and whether to retry it.
3. How cookies, sessions, caching and ETags layer state onto a stateless protocol.
4. How to make a payment request safe to retry.

If any of these is shaky, revisit that topic before starting [Module 02](../../02-authentication-authorization/).

---

← [Idempotency](../16-idempotency/) · [Module index](../) →

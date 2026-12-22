# Topic 05 — Same-Origin Policy and CORS

> The browser forbids pages from reading answers from foreign origins. CORS is how a server allows exceptions.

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

A **post office with a careful clerk** who fetches letters for you.

A stranger at the next counter says: "Please fetch Ada's post and read it to me." The clerk goes and fetches it, because the request came with Ada's card. But before reading it out, the clerk looks for a note from the sender: "May be read by this person" (**Access-Control-Allow-Origin**). Without the note, the letter stays shut.

Note two things. The trip **did take place**, and only the reading was prevented. And the rule applies to *this clerk*. Whoever goes to the sender in person (**curl, another server**) does not meet a clerk at all.

## Origin

An origin is **scheme + host + port**.

| Compared with `https://shop.example` | Same origin? |
|---|---|
| `https://shop.example/cart` | yes, the path does not count |
| `http://shop.example` | no, scheme |
| `https://api.shop.example` | no, host |
| `https://shop.example:8443` | no, port |

**Origin is not site.** `api.shop.example` and `shop.example` are different origins, but the *same site*. Cookies and `SameSite` go by site, and CORS goes by origin. This difference matters in Topic 06.

## The same-origin policy

Without it, any page could read your e-mails, because the browser sends your cookies along. So:

| A foreign page may | |
|---|---|
| Embed pictures, scripts, styles | yes |
| Send forms and simple requests | **yes** |
| Read the answer | **no**, unless CORS allows it |

## CORS: the exception

The server says in the answer who may read it:

```http
Access-Control-Allow-Origin: https://app.example
Access-Control-Allow-Credentials: true
Vary: Origin
```

### Simple requests

`GET`, `HEAD` and `POST` with ordinary headers and a form's content type are sent **at once**. The browser only checks afterwards whether the page may read the answer.

The script shows what follows: a foreign page sends a POST, gets an error message, and the order was created all the same. **CORS is no protection against CSRF** (Topic 06).

### Preflight

Anything else, such as `DELETE`, `Content-Type: application/json` or `Authorization`, is asked for first:

```
OPTIONS /orders                             →
  Origin: https://app.example
  Access-Control-Request-Method: DELETE
                                            ←  204
                                               Access-Control-Allow-Origin: https://app.example
                                               Access-Control-Allow-Methods: GET, POST, DELETE
                                               Access-Control-Max-Age: 600
DELETE /orders/17                           →
```

If the answer is no, the actual request is never sent. `Max-Age` saves asking again. Browsers set an upper limit (two hours in Chrome).

The preflight carries **no cookies and no token**. So it must be answered before the login check, or you get the classic 401 on `OPTIONS`.

### With cookies

With `credentials: "include"`, the server has to name the exact origin **and** send `Allow-Credentials: true`. `*` does not count then.

## The dangerous mistake

```ts
res.setHeader("Access-Control-Allow-Origin", req.headers.origin);   // "so that it works"
res.setHeader("Access-Control-Allow-Credentials", "true");
```

Now **every** page in the world may read the data of your logged-in users. The same-origin policy is switched off.

Half-hearted checks have holes too:

| Check | Gets through |
|---|---|
| `origin.endsWith("example.com")` | `https://evilexample.com` |
| `origin.startsWith("https://app.example")` | `https://app.example.evil.test` |
| `/^https:\/\/app.example$/` | `https://appxexample` (a dot matches anything) |
| Exact list | Nobody |

`Origin: null` does not belong on the list either. A frame with `sandbox` sends exactly that.

## Simplest solution: avoid it

If the page and the API share an origin (`shop.example` and `shop.example/api`, through the proxy), you need no CORS. Fewer headers, no preflight, less delay.

## In production

- An exact list from the configuration, different for test and production. No `localhost` in production.
- Always `Vary: Origin`, also if the origin is not allowed. Otherwise a cache delivers the answer for one origin to another.
- `Access-Control-Expose-Headers` for your own headers that the page has to read, such as `RateLimit-Remaining`.
- A public API without cookies may use `*` without worry.
- WebSockets know no CORS. Check `Origin` yourself (Module 03, Topic 08).

## Common mistakes

- Seeing CORS as protection for the server. It protects the *user's data from foreign pages*, in browsers only.
- Solving the error with `mode: "no-cors"`. The request is then sent, but the answer is empty.
- CORS headers missing on error answers. The console then shows a CORS error instead of the real 500.

## Advantages and disadvantages

**Advantages**

- Pages and APIs can be on different domains, in a controlled way.
- The server decides for each origin.

**Disadvantages**

- An additional round trip for many requests.
- Error messages are vague on purpose, and people then open up too much.

## When to use it, and when not

**Use it when**

- Your own frontend is on another origin, or your API is meant for foreign pages.

**Avoid it when**

- Everything can be on one origin.
- Only servers call your API. Then CORS has no effect at all.

## Interview questions

**Does CORS protect my API from attackers?** No. Outside browsers nobody obeys it, and simple requests arrive in any case. You need authentication and access checks.

**What is a preflight request?** An `OPTIONS` with which the browser asks whether method and headers are allowed, before it sends a request that a simple form could not send.

## Exercises

1. A page on `https://app.example` calls `https://api.example` with `Content-Type: application/json`. How many requests go out the first time?
2. curl gets an answer, the browser reports a CORS error. Is the API broken?

<details><summary>Answers</summary>

1. Two: `OPTIONS`, then the real one.
2. No. curl knows no CORS. The answer lacks the header for this origin.
</details>

## Summary

The same-origin policy prevents foreign pages from reading answers, not from sending requests. CORS lets a server allow reading for certain origins. Unusual requests are asked for first with OPTIONS. With cookies, the exact origin has to be named. Never send the origin back unchecked, use an exact list and Vary: Origin, and do not rely on CORS against CSRF or attackers with curl.

## Quiz

1. What makes up an origin?
2. Does a blocked simple POST reach the server?
3. Why may `*` not be combined with cookies?
4. When is there a preflight?
5. Why `Vary: Origin`?

<details><summary>Quiz answers</summary>

1. Scheme, host and port.
2. Yes. Only reading the answer is prevented.
3. Any page could read personal data. So the browser demands the exact origin.
4. For methods, headers or content types that a plain form could not send.
5. So that a cache does not give the answer for one origin to another.

</details>

## Runnable code

- [code/cors.ts](code/cors.ts): A real API and a client with the browser's rules: reading, writing, preflight, cookies, and four wrong ways to check the origin

---

← [CSP and Security Headers](../04-csp-and-security-headers/) · [Cross-Site Request Forgery (CSRF)](../06-csrf/) →

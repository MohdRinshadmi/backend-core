# Topic 06 — Cross-Site Request Forgery (CSRF)

> The browser adds your cookie to every request, even if a foreign page triggered it. So the server has to ask where a request comes from.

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

You are a regular at a bank, and the staff **recognise you by your face**. No signature needed.

Somebody gives you a stack of papers on the street: "Could you hand these in for me? It is a survey." In between lies a transfer order. You hand over the stack, the bank recognises you, and transfers the money (**the cookie goes along automatically**).

The bank did check *who* came. It did not ask *whether you wanted this*.

Two solutions. Orders are only valid on a form from this branch with today's stamp (**token**). Or the clerk asks: "Where did you get this paper?" (**Origin, Sec-Fetch-Site**).

## How the attack works

You are logged in to `bank.example`, and visit another page:

```html
<!-- on evil.example -->
<form action="https://bank.example/transfer" method="POST">
  <input name="to" value="eve"><input name="amount" value="1000">
</form>
<script>document.forms[0].submit()</script>
```

The browser sends the form, **with your cookie**. The attacker cannot read the answer (Topic 05), but does not need to. The money is gone.

Three conditions are needed: the login is sent **automatically** (a cookie, or Basic Auth), the request **changes something**, and the attacker **knows all the values**.

It follows that an API which only uses `Authorization: Bearer` from JavaScript is not affected. The browser does not add this header by itself.

## Defence 1: SameSite

```
Set-Cookie: __Host-session=…; Secure; HttpOnly; Path=/; SameSite=Lax
```

| Value | Cookie on requests from foreign sites |
|---|---|
| `Strict` | Never. Even a link from an e-mail opens the page logged out |
| `Lax` | Only when clicking on a link (a GET that changes the page) |
| `None` | Always. Needs `Secure` |

Always set it explicitly. Chrome treats a cookie without a value as `Lax`, but lets it through with a POST for the first two minutes. Other browsers have other defaults.

Two gaps remain, and the script shows both:

- **A GET that changes something.** `Lax` lets it pass.
- **Subdomains.** `blog.shop.example` is the *same site*. If somebody takes it over, `SameSite` does not help, not even `Strict`.

## Defence 2: ask where it comes from

Browsers say honestly where a request originates. JavaScript on a page cannot forge these headers:

```ts
const site = req.headers["sec-fetch-site"];
const ok = site ? site === "same-origin" : req.headers.origin === "https://shop.example";
if (changes(req) && !ok) return res.writeHead(403).end();
```

`Sec-Fetch-Site` is `same-origin`, `same-site`, `cross-site` or `none` (typed in by hand). All current browsers send it. For older ones compare `Origin`. If both are missing, refuse.

It is a few lines, without any state, and it closes the subdomain gap. For new applications this is the best start, together with `Lax`.

## Defence 3: token

The server puts a random value into its own form, and demands it back. The foreign page cannot read the value (same-origin policy).

Important: the token has to **belong to the session**. Otherwise the attacker takes a valid one from their own session:

```ts
token = random + "." + HMAC(key, sessionId + random)
```

Most frameworks have this built in (Django, Rails, Laravel, Spring). Switch it on, and do not build it yourself.

## Comparison from the script

Money lost per attack:

| | Hidden form | Link to a GET | From a subdomain | Eve's token |
|---|---|---|---|---|
| No defence | 100 | 100 | 100 | 100 |
| `SameSite=Lax` | – | 100 | 100 | – |
| `SameSite=Strict` | – | – | 100 | – |
| `Sec-Fetch-Site` | – | 100 | – | – |
| Token | – | 100 | – | – |

The column for GET is the lesson: **GET must not change anything** (Module 01, Topic 17). No usual protection checks a GET.

## Login too

An attacker can log the victim in to the *attacker's* account. The victim then enters an address or a credit card, and the attacker reads it later. So protect the login form as well, and with OAuth use `state` (Module 02, Topic 06).

## In production

- `SameSite=Lax`, plus the check of `Sec-Fetch-Site` for everything except GET, HEAD and OPTIONS, in one central place.
- The prefix `__Host-` prevents subdomains from setting your cookie.
- Ask for the password or the second factor again for money, e-mail changes and deletion.
- Exceptions for webhooks: they come without a cookie, and prove themselves with a signature.

## Common mistakes

- Relying on CORS. A simple POST arrives (Topic 05).
- "We only accept JSON", without checking the `Content-Type`. A form can send `text/plain` whose content looks like JSON.
- The token in a cookie only. The browser sends that automatically as well, which proves nothing.
- A token in the URL. It ends up in logs and in the `Referer`.

## Advantages and disadvantages

**Advantages of checking the origin**

- No state, no hidden fields, one place in the code.

**Disadvantages**

- Depends on the browser. So combine it with `SameSite`.
- Tokens get in the way of cached pages and of several tabs after a new login.

## When to use it, and when not

**Use it when**

- Every application with login by cookie.

**Avoid it when**

- APIs that only accept a token in the `Authorization` header.
- It does not help against XSS. A script on your own page passes every check.

## Interview questions

**Why does CSRF work at all?** The browser attaches cookies by target, not by the page that triggers the request. The server sees a valid session.

**Is `SameSite=Lax` enough?** For much, yes. GETs that change something and attacks from subdomains remain. So add a check of the origin or a token.

## Exercises

1. An API reads the session from an `HttpOnly` cookie. Does `HttpOnly` protect against CSRF?
2. `GET /logout` ends the session. What can a foreign page do?

<details><summary>Answers</summary>

1. No. It prevents reading by scripts, and the attack does not need to read anything.
2. Log out the user, for example through a link. Annoying rather than dangerous, but a sign that GET changes something. Use POST.
</details>

## Summary

With CSRF, a foreign page uses the fact that the browser sends cookies by itself. Set SameSite=Lax explicitly, and check Sec-Fetch-Site or Origin for every request that changes something. Alternatively use a token tied to the session. GET must never change anything, subdomains count as the same site, and against XSS none of this helps.

## Quiz

1. Which condition makes CSRF possible?
2. When does `Lax` send the cookie from a foreign page?
3. Why must the token belong to the session?
4. Which values can `Sec-Fetch-Site` have?
5. Is an API with bearer tokens affected?

<details><summary>Quiz answers</summary>

1. The login is attached automatically, e.g. as a cookie.
2. When navigating by GET, for example by clicking on a link.
3. Otherwise the attacker uses a valid token from their own session.
4. `same-origin`, `same-site`, `cross-site`, `none`.
5. No, as long as the token is not in a cookie. The browser does not send it by itself.

</details>

## Runnable code

- [code/csrf.ts](code/csrf.ts): Four attacks against six configurations: SameSite, Sec-Fetch-Site and a token tied to the session, with a browser that decides about the cookie

---

← [Same-Origin Policy and CORS](../05-cors/) · [Server-Side Request Forgery (SSRF)](../07-ssrf/) →

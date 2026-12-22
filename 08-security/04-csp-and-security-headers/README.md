# Topic 04 — CSP and Security Headers

> With a few headers, you tell the browser what your page never does. Then it stops an attacker who tries it anyway.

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

A **company gives its doorman a list**.

"Only people with today's badge may work here" (**nonce**). Someone who climbed in through the window has no badge, and is thrown out, even though they are already in the building.

"Yesterday's badges are not valid" (**new for each answer**).

"Whoever has a badge may bring helpers" (**strict-dynamic**).

A list with "everyone who looks friendly" (**unsafe-inline**) is not a list.

The window should be closed all the same. The doorman is the second layer, for the day on which somebody forgets it.

## Content Security Policy

XSS (Topic 03) means: a foreign script is in your page. CSP makes sure that it **does not run**.

```http
Content-Security-Policy:
  script-src 'nonce-Rk3x…' 'strict-dynamic';
  object-src 'none';
  base-uri 'none';
  frame-ancestors 'none';
  form-action 'self'
```

```html
<script nonce="Rk3x…">start()</script>     ← runs
<script>steal()</script>                     ← blocked, no nonce
<img src=x onerror="steal()">                ← blocked, attributes cannot have one
```

The **nonce** is a random value, new for every answer. The attacker cannot know it when they store their text.

| Rule | Effect |
|---|---|
| `script-src 'nonce-…'` | Only scripts with this value |
| `'strict-dynamic'` | Scripts that run may load further ones. Lists of hosts are then ignored |
| `'sha256-…'` | For static pages: this exact content is allowed |
| `object-src 'none'` | No plugins |
| `base-uri 'none'` | Nobody can redirect your relative addresses |
| `frame-ancestors 'none'` | Nobody may embed the page (clickjacking) |
| `form-action 'self'` | Forms send only to you |
| `default-src` | For all kinds of loading without a rule of their own. Does **not** apply to the last three above |

### Policies that only look strict

| Policy | Why it does not help |
|---|---|
| `script-src 'self' 'unsafe-inline'` | Inline is exactly what XSS is |
| `script-src https:` | The attacker has HTTPS too |
| `script-src https://cdn.example` | Anyone can upload something to a public CDN |
| `img-src 'self'` alone | Nothing is said about scripts, so all are allowed |

That is why today one uses nonces instead of lists of hosts.

## Introducing it

1. `Content-Security-Policy-Report-Only` with the strict policy. Nothing is blocked, and the browser reports.
2. Read the reports. Replace `onclick="…"` with `addEventListener`, and put nonces on your own scripts.
3. When only browser extensions are reported, switch over.

## The other headers

| Header | Protects against |
|---|---|
| `Strict-Transport-Security: max-age=31536000; includeSubDomains` | The first request without encryption (Module 01, Topic 02) |
| `X-Content-Type-Options: nosniff` | The browser guessing that a text is a script |
| `Referrer-Policy: strict-origin-when-cross-origin` | Addresses with personal content reaching others |
| `Permissions-Policy: camera=(), microphone=()` | Foreign scripts using devices |
| `Cross-Origin-Opener-Policy: same-origin` | Other windows having access to yours |
| `Cross-Origin-Resource-Policy: same-site` | Other pages embedding your files |
| `Cache-Control: no-store` | Personal pages staying in the cache |

**Remove:** `X-Powered-By` and exact versions in `Server`. `X-XSS-Protection` is obsolete, and modern browsers ignore it.

**Clickjacking:** a foreign page lays your page invisibly over its own button. The victim believes they are clicking on "Win", and clicks on "Delete account". `frame-ancestors` prevents it. `X-Frame-Options: DENY` is the older form.

## For APIs

JSON answers need less: `default-src 'none'; frame-ancestors 'none'`, `nosniff`, the right `Content-Type` and `no-store` for personal data.

## In production

- Set headers in one place (middleware such as `helmet`, or the proxy), for error pages too.
- Pages with a nonce do not belong in a shared cache, as all visitors would get the same one. For static pages use hashes.
- Test in the pipeline: a script that requests the most important pages and checks the headers.
- Introduce HSTS slowly. `includeSubDomains` also hits the forgotten `intranet.` without a certificate.

## Common mistakes

- The same nonce for all answers, for example set at the start of the server.
- A template that adds the nonce to *every* script, including the injected one.
- Headers only on status 200.
- Adding a `<meta>` CSP and relying on `frame-ancestors`. It does not work there.

## Advantages and disadvantages

**Advantages**

- A forgotten XSS does not become an incident.
- The reports show you what is really running on your page.
- Most headers cost one line.

**Disadvantages**

- Old pages with many inline scripts need rebuilding.
- Foreign widgets can break.

## When to use it, and when not

**Use it when**

- Every HTML page, above all those with a login.

**Avoid it when**

- As a replacement for encoding. CSP is the second layer, not the first.

## Interview questions

**How does a nonce-based CSP stop XSS?** Only scripts with the random value of this answer run. The injected one does not have it, because it was stored before the value existed.

**Why are lists of allowed hosts weak?** Large hosts also deliver content that attackers can control, or old libraries that can be misused.

## Exercises

1. `script-src 'self' 'nonce-abc'`, and the server always sends `abc`. What is wrong?
2. Which header stops your page from being shown in a foreign frame?

<details><summary>Answers</summary>

1. The attacker reads the value once and uses it in their script. It has to be random and new each time.
2. `Content-Security-Policy: frame-ancestors 'none'`.
</details>

## Summary

A strict CSP with a nonce lets only your own scripts run, so that an XSS bug stays without effect. Avoid `unsafe-inline` and lists of hosts, and introduce it in report mode. Add HSTS, nosniff, a referrer policy and frame-ancestors, set centrally and checked automatically. All of this is the second layer, and correct encoding remains the first.

## Quiz

1. What is a nonce in a CSP?
2. What does `'strict-dynamic'` allow?
3. What does `nosniff` do?
4. How do you introduce a CSP without breaking the page?
5. What is clickjacking?

<details><summary>Quiz answers</summary>

1. A random value for this one answer, which allowed scripts carry.
2. Scripts that are already trusted may load further scripts.
3. The browser keeps to the `Content-Type` and does not guess.
4. First `Content-Security-Policy-Report-Only`, evaluate reports, then switch over.
5. A foreign page embeds yours invisibly and steals clicks.

</details>

## Runnable code

- [code/headers.ts](code/headers.ts): A server with a new nonce for each page, a small model of which scripts the browser then runs, four weak policies, and a check for the pipeline

---

← [Cross-Site Scripting (XSS)](../03-xss/) · [Same-Origin Policy and CORS](../05-cors/) →

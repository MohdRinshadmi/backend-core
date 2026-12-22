# Topic 06 — Request Headers

> Headers carry everything about a request that is not the resource itself: who is asking, what they can read, and what they already have.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 11 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

The body of a request is the letter. The headers are everything written **on the envelope**:

- `Host`: which flat in the building
- `Authorization`: your ID, clipped to the front
- `Content-Type`: "contains a form in JSON"
- `Accept`: "please reply in English, or French if you must"
- `If-None-Match`: "I already have version 7, so do not resend it"

Anyone can write anything on an envelope. A return address does not prove who sent it.

## The important ones

| Header | Says | Example |
|---|---|---|
| `Host` | Which site on this IP | `api.example.com` |
| `Authorization` | Credentials | `Bearer eyJ…` |
| `Cookie` | Stored cookies | `sid=abc` |
| `Content-Type` | Format of **this** body | `application/json` |
| `Content-Length` | Size of this body in bytes | `42` |
| `Accept` | Formats I can read back | `application/json` |
| `Accept-Encoding` | Compressions I can read | `br, gzip` |
| `Accept-Language` | Preferred languages | `ml, en;q=0.8` |
| `If-None-Match` | My cached version | `"v7"` |
| `If-Match` | Only write if still this version | `"v7"` |
| `Range` | Only these bytes | `bytes=0-1023` |
| `Origin` | Which site's script is calling | `https://app.example.com` |
| `Referer` | Page that linked here (misspelled in the spec) | a URL |
| `User-Agent` | Client software | `curl/8.4.0` |
| `X-Forwarded-For` | Client IP, as reported by proxies | `203.0.113.9, 10.0.0.2` |
| `traceparent` | Distributed trace ID (Module 12) | `00-4bf9…-01` |
| `Idempotency-Key` | Deduplicate this write (Topic 16) | a UUID |

## How they work

- Names are case-insensitive. Node lowercases them, so read `req.headers["content-type"]`.
- Values are text. HTTP has no types, so parse and validate them.
- Duplicates are normally joined with commas. `Set-Cookie` is the exception and stays a list.
- HTTP/2 and HTTP/3 send names in lowercase and replace the request line with pseudo-headers: `:method`, `:path`, `:scheme`, `:authority`.

**Quality values** rank preferences. `Accept: text/html, application/json;q=0.9, */*;q=0.1` means HTML first (default `q=1`), then JSON, then anything.

```ts
// Pick the best type we support, or null (→ 406)
function negotiate(accept: string | undefined, offered: string[]): string | null {
  if (!accept) return offered[0];
  const wanted = accept.split(",").map((part) => {
    const [type, ...params] = part.trim().split(";").map((s) => s.trim());
    const q = params.find((p) => p.startsWith("q="));
    return { type, q: q ? Number(q.slice(2)) : 1 };
  }).filter((w) => w.q > 0).sort((a, b) => b.q - a.q);
  for (const { type } of wanted)
    for (const o of offered)
      if (type === o || type === "*/*" || (type.endsWith("/*") && o.startsWith(type.slice(0, -1)))) return o;
  return null;
}
```

## Getting the real client IP

Each proxy **appends** the address it saw. A client can send a fake `X-Forwarded-For` first, so the left side cannot be trusted. Count from the right, past the proxies you run:

```ts
function clientIp(xff: string | undefined, socketIp: string, trustedProxies: number): string {
  const chain = [...(xff?.split(",").map((s) => s.trim()) ?? []), socketIp];
  return chain[Math.max(0, chain.length - 1 - trustedProxies)];
}
// client → your one proxy → app. Attacker sends "X-Forwarded-For: 1.2.3.4".
// chain = [1.2.3.4, realIp, proxyIp]; trustedProxies = 1 → realIp
```

## In production

- Servers cap total header size (Node defaults to 16 KB) and answer `431`. Oversized cookies are the usual cause.
- **Never log** `Authorization` or `Cookie`.
- Request smuggling happens when a proxy and a backend disagree about `Content-Length` and `Transfer-Encoding`. Keep both patched and reject requests carrying both.

## Common mistakes

- Trusting `User-Agent`, `Referer` or `X-Forwarded-For` for security decisions.
- Building links, such as password-reset URLs, from `Host`. An attacker sets it and receives the token. Use a configured base URL.
- Mixing up `Accept` (what I want) and `Content-Type` (what I am sending).

## Advantages and disadvantages

**Advantages**

- Metadata stays separate from content, so proxies can act without reading bodies.
- Easy to extend. Unknown headers are ignored.

**Disadvantages**

- Plain text, repeated on every request (HTTP/2 compresses them).
- Anyone can forge them, and many people forget this.

## When to use it, and when not

**Use it when**

- Put information about the request there: credentials, formats, caching, tracing.

**Avoid it when**

- Business data belongs in the body or URL.
- Large values: servers limit total header size, often to 8–16 KB.

## Interview questions

**`Origin` versus `Referer`?** `Origin` is only scheme, host and port, and is used by CORS and CSRF checks. `Referer` may include the path and is often trimmed for privacy.

**Can JavaScript set any header?** No. Browsers forbid scripts from setting names such as `Host`, `Cookie` and `Origin`. Non-browser clients can set anything.

## Exercises

1. `Accept: application/xml` arrives and you only serve JSON. What are the options?
2. With two trusted proxies, which entry of `a, b, c` plus socket IP `d` is the client?

<details><summary>Answers</summary>

1. Return 406, or send JSON anyway. The spec permits both, and many APIs choose the second.
2. The chain is `a, b, c, d`. Skip two from the right (`d`, `c`) to reach `b`.
</details>

## Summary

Request headers describe the client, its credentials, the formats it can handle, and what it already has. Names ignore case and values are untrusted text. `Accept` is what you want back; `Content-Type` is what you are sending. For the client's real IP, count from the right of `X-Forwarded-For`.

## Quiz

1. Are header names case-sensitive?
2. Which header must every HTTP/1.1 request contain?
3. What does `q=0.5` express?
4. Which side of `X-Forwarded-For` can an attacker write?
5. `Accept` or `Content-Type` for the body you are sending?

<details><summary>Quiz answers</summary>

1. No.
2. `Host`.
3. A lower preference. The default is 1.
4. The left.
5. `Content-Type`.

</details>

## Runnable code

- [code/headers.ts](code/headers.ts): Content negotiation with quality values, and finding the real client IP when an attacker forges X-Forwarded-For

---

← [HTTP Status Codes](../05-status-codes/) · [Response Headers](../07-response-headers/) →

# Cross-Site Request Forgery (CSRF) — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The defences check only methods that change something. Under the rules, a GET is harmless. Only `Strict` holds back the cookie here too. The mistake is the route itself.

**2.** `blog.shop.example` and `shop.example` are the same site. The cookie is sent along.

**3.** Its page may load yours, but may not read the content. That is the same-origin policy.

## B. Build

**4.** See the cheat sheet. Keep the exception as narrow as possible, and make sure that the webhook route ignores the session.

**5.** Expect 200, 403, 403, 403, 200 (with the right `Origin`). The subdomain is the case that is most often forgotten.

**6.** Put the time into the signed part: `time.random.HMAC(session, time, random)`. Check the signature first, and then the time.

**7.** Before login there is no session, so create a temporary one, or rely on `Sec-Fetch-Site`. After login issue a new session ID.

## C. Reason

**8.** The requests are now `same-site` and no longer `same-origin`. Compare `Origin` with a list that contains exactly `https://app.shop.example`, and configure CORS with cookies. All other subdomains stay outside.

**9.** Not as the only protection. `Referer` is often missing for reasons of privacy. If you refuse then, you lose users, and if you allow it, the attacker simply suppresses it. `Origin` and `Sec-Fetch-Site` are made for this.

**10.** Nothing. The script runs on the right origin, can read tokens, and sends requests that look genuine.

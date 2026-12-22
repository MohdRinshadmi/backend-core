# Topic 07 — Server-Side Request Forgery (SSRF)

> If users may tell your server which address to fetch, they can reach everything your server can reach.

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

A **messenger with a key to the whole building**.

Visitors stay in the lobby. But there is a service: "Give me a room number, and I will fetch what is there." Intended for the exhibition rooms.

A visitor says: "Please fetch the folder from the director's office." The messenger has the key, goes there, and comes back with it. No door was broken open. The messenger was **polite and allowed to go everywhere**.

A list of forbidden room numbers does not help. "The room on the left of 101." "Room one hundred and two, in French." "Room 5, where there is a note: please go to the director's office." (**redirect**). The messenger has to look at the **door they are really standing in front of**.

## Where it occurs

Wherever your server fetches an address from a user:

- webhooks that customers set up (Module 03, Topic 10)
- "import a picture from a URL", previews of links
- PDF from HTML: the page contains `<img src="http://…">`
- RSS, calendar, OpenID discovery, XML with external entities

## What attackers look for

| Target | Why |
|---|---|
| `169.254.169.254` | The cloud's metadata service. Gives out access keys of the server |
| `127.0.0.1`, `localhost` | Admin ports that rely on "only reachable locally" |
| `10.x`, `192.168.x` | Databases, Redis, Elasticsearch, internal tools |
| `file:///etc/passwd` | Files, if the library supports this scheme |

Even without seeing the answer (**blind**), status and duration tell which ports are open.

## Why a list of forbidden names fails

The script tries six ways against a filter for `localhost`, `127.0.0.1` and `169.254.169.254`:

| Way | Example | Filter by name |
|---|---|---|
| Direct | `http://169.254.169.254/` | stopped |
| As a number | `http://2130706433/` | **through** |
| IPv6 spelling | `http://[::ffff:7f00:1]/` | **through** |
| Own domain | `innocent.example` with an A record to `169.254.169.254` | **through** |
| Redirect | A good address answers `302` to the bad one | **through** |
| Rebinding | The first DNS answer is good, the second bad | **through** |

## How to do it properly

**First choice: no free addresses.** If only three partners come into question, use a list of allowed hosts. Then you are done.

**If any address has to be possible:**

1. **Parse** with `new URL`. That turns numbers and hex into an ordinary IP address.
2. Only `https:` (perhaps `http:`), only ports 443 and 80, no user name in the URL.
3. **Resolve the name once**, and check *all* the addresses returned against private ranges.
4. **Connect to exactly the address you checked.** Otherwise DNS can answer differently the second time.
5. **Follow redirects yourself**, with the full check each time, at most three.
6. Limits: time, size, and do not return the raw answer to the user.

In Node, steps 3 and 4 belong together in a custom `lookup`:

```ts
http.get({ host, lookup: (host, options, done) => { /* resolve, check, done(null, address, 4) */ } });
```

Be careful: **if `host` is already an IP address, Node never calls `lookup`.** The script proves it. So check literal addresses separately.

### Which addresses are not public?

More than you would think: `0.0.0.0/8`, `10/8`, `100.64/10`, `127/8`, `169.254/16`, `172.16/12`, `192.168/16`, `224/4`, `240/4`. For IPv6 the other way round is easier: allow only `2000::/3`, without the ranges that carry an IPv4 address inside (`2002::/16`, `2001::/32`).

`net.BlockList` does the arithmetic. Use it instead of regular expressions.

## Second layer: the network

Code will have a gap one day. So:

- Run the fetching service **on its own**, in a network without access to internal systems. A firewall rule for outgoing traffic replaces half of this lesson.
- Or send everything through an **egress proxy** that checks centrally (Smokescreen by Stripe does this).
- Cloud: enforce **IMDSv2** on AWS. The metadata service then demands a `PUT` and a header first, which simple SSRF cannot send.
- Protect internal services with a login (Module 02, Topic 10). "Only reachable internally" is no protection.

## In production

- *One* function `fetchExternal` for the whole code base, and a lint rule against direct `fetch` with foreign addresses.
- Do not give details in the error message: "address not allowed", and not "connection refused on port 6379".
- Log target, resolved address and user.
- With a headless browser for PDFs, the rules have to apply *in the browser*: proxy, or request interception.

## Common mistakes

- Checking and then calling `fetch(url)`. Between the two, DNS is asked again.
- `redirect: "follow"`, which is the default.
- Forgetting IPv6.
- Checking only the first of several addresses.

## Advantages and disadvantages

**Advantages of a checked address**

- Customers can still enter any public address.
- Spellings, DNS and redirects no longer matter.

**Disadvantages**

- It has to be carefully built, and used everywhere.
- Customers' internal test systems are no longer reachable.

## When to use it, and when not

**Use it when**

- The address, or even a part of it, comes from outside. A host name from the database that a customer entered counts as well.

**Avoid it when**

- The address is fixed in the configuration. Then the check is unnecessary.

## Interview questions

**What is SSRF?** An attacker makes the server send requests to targets of their choice, and so reaches internal systems the attacker could not reach directly.

**What is DNS rebinding?** A name gives a harmless address when it is checked, and an internal one when connecting. The remedy is to resolve once and connect to the checked address.

## Exercises

1. A check allows only `https://` and blocks `localhost`. Name two ways past it.
2. Why is an allowed list of hosts safer than a list of forbidden ones?

<details><summary>Answers</summary>

1. Your own domain that points to `127.0.0.1`, or a public address that redirects to an internal one.
2. Forbidden things have countless spellings. Allowed ones are few, and you know them.
</details>

## Summary

With SSRF, your server fetches addresses for an attacker, from within your network. Lists of forbidden names do not help against numbers, own domains, redirects and rebinding. Prefer a list of allowed targets. Otherwise parse, resolve once, check all addresses, connect to exactly the one checked, and repeat this for every redirect. In addition, run the fetching part in a network that cannot reach anything internal.

## Quiz

1. Why is `169.254.169.254` so popular?
2. What is `http://2130706433/`?
3. Why must you check redirects yourself?
4. What does IMDSv2 change?
5. When does Node not call `lookup`?

<details><summary>Quiz answers</summary>

1. There is the cloud's metadata service, which can give out access keys.
2. `127.0.0.1` written as one number.
3. The first address is harmless, and the target is only in the answer.
4. It demands a token through a PUT with a header, which a simple SSRF cannot send.
5. If the host is already an IP address.

</details>

## Runnable code

- [code/ssrf.ts](code/ssrf.ts): Six ways to an internal address against three versions of the same function, and a guarded lookup with real sockets

---

← [Cross-Site Request Forgery (CSRF)](../06-csrf/) · [Broken Access Control](../08-broken-access-control/) →

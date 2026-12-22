# Topic 08 — Rate Limiting

> Limit how much each caller may do, so that one cannot use up what is there for all.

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

A **drinks stand at a party** with vouchers.

**Fixed window:** everyone gets five vouchers on the hour. Clever guests use five at 8:59 and five at 9:00, and ten are in hand.

**Token bucket:** every twelve minutes, a voucher is dropped into your cup. At most five fit in. If you have waited for a while, you can treat your friends (**burst**), but in the long run nobody gets more than five an hour.

With three stands that keep separate lists, you get three times as many. They need **one common list**.

And "no more for you" is less annoying if you add "again in twelve minutes" (**Retry-After**).

## What for?

- **Protection** against errors and attacks: endless loops, scrapers, guessing passwords.
- **Fairness**: one customer must not slow down the others.
- **Cost**: every call to a paid service costs money.
- **Plans**: free 100 per hour, paid 10,000.

## Five algorithms

| Algorithm | Idea | Memory per caller | Weakness |
|---|---|---|---|
| Fixed window | Counter per minute | 1 number | Double the amount at the border |
| Sliding log | Store every time stamp | One per request | Memory |
| **Sliding counter** | Weigh the previous window | 2 numbers | Slightly inexact |
| **Token bucket** | Bucket fills steadily, each request takes a token | 2 numbers | Two settings to understand |
| Leaky bucket | Queue with constant outflow | Queue | Delays instead of refusing |

### The problem at the border

Limit 100 per minute, fixed windows. 100 requests at 12:00:59 and 100 at 12:01:00: 200 in two seconds, and all allowed.

### Sliding counter

```
estimate = current + previous × (share of the previous window that is still in view)
         =   30    +   80     ×  0.75  =  90     → below 100, allowed
```

### Token bucket

Capacity 20, refill 5 per second. Short bursts up to 20 are fine, and in the long run 5 per second. The bucket is not filled by a timer, but calculated at each request:

```ts
tokens = Math.min(capacity, tokens + (now - last) * rate);
if (tokens >= 1) { tokens -= 1; allow(); }
```

This is the best choice for most APIs, because real clients come in bursts.

## Who is "the caller"?

| Key | Suitable for |
|---|---|
| User or API key | Everything after login |
| IP address | Before login. Whole offices and mobile networks share one |
| Account **and** IP | Login: protects against guessing, without locking out others |

Use several limits at once: per second *and* per day, per user *and* in total. Expensive requests may cost more tokens.

## The answer

```
HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Limit: 100
RateLimit-Remaining: 0
RateLimit-Reset: 12
```

Send the numbers with successful answers too, so that good clients slow down by themselves.

## Over several servers

With counters in memory, each server counts for itself: 5 servers × 100 = 500. Therefore count in Redis, in **one atomic step** (a Lua script). Reading, calculating, writing from two servers at once allows too many (Module 04, Topic 06).

**What if Redis fails?** Decide beforehand. Mostly *fail open*, with a rough local limit. For login rather *fail closed*, or also a local limit.

## In production

- First only **observe**: log who would be limited. Then switch on.
- As early as possible: CDN or gateway for IP limits, application for users and plans.
- Read the IP only from a trusted `X-Forwarded-For`, or everyone can invent a new one per request.
- Rate limiting is not overload protection. A thousand callers, each within their limit, can still be too much (Topic 11).

## Common mistakes

- Counters in memory with several servers.
- `INCR` and `EXPIRE` as two steps. If the process dies in between, the caller is blocked for ever.
- 429 without `Retry-After`. Clients then try again at once.
- Limits on the login by account alone. Then anyone can lock out anyone.

## Advantages and disadvantages

**Advantages**

- One faulty or malicious caller does not harm the others.
- Costs stay predictable.
- Guessing passwords becomes pointless.

**Disadvantages**

- Legitimate users can be hit, above all behind a shared IP.
- One more access to a store for each request.

## When to use it, and when not

**Use it when**

- Every public API, login, password reset, sending messages, expensive reports.

**Avoid it when**

- As the only protection against overload or a distributed attack.
- Between internal services, better use limits on concurrency (Topics 10 and 11).

## Interview questions

**Token bucket or fixed window?** Token bucket allows defined bursts and has no border problem. Fixed window is the simplest, and enough for rough limits.

**How do you limit over several servers?** A shared store with an atomic operation, for example a Lua script in Redis. For very many requests, hand out portions to each server and settle up later.

## Exercises

1. Capacity 10, 2 tokens per second. A client has been quiet for a long time, and then sends 15 at once. How many are allowed? When is the next one?
2. Limit 100 per minute. The last window had 80, the current one 30, and 15 seconds have passed. Sliding counter: allowed?

<details><summary>Answers</summary>

1. 10. The next after half a second.
2. 30 + 80 × 0.75 = 90 < 100. Yes.
</details>

## Summary

Rate limits protect against abuse and keep things fair. Token bucket allows bursts and limits the average, the sliding counter is a good approximation with two numbers, and the fixed window lets through double at the border. Choose the key carefully, answer with 429 and Retry-After, and count atomically in a shared store if you have several servers.

## Quiz

1. Which status code signals a rate limit?
2. What is the weakness of a fixed window?
3. What do the two settings of a token bucket mean?
4. Why must counting be atomic?
5. What tells the client when to try again?

<details><summary>Quiz answers</summary>

1. 429 Too Many Requests.
2. Up to double the amount around the border between two windows.
3. Capacity is the largest burst, and refill rate the long-term average.
4. Two simultaneous requests could read the same value, and both be allowed.
5. The `Retry-After` header.

</details>

## Runnable code

- [code/limiters.ts](code/limiters.ts): Four algorithms with a simulated clock, the burst at the border, two servers that count separately, and middleware with correct headers

---

← [Consistent Hashing](../07-consistent-hashing/) · [Timeouts and Retries](../09-timeouts-and-retries/) →

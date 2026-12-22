# Topic 10 — Webhooks

> A webhook is a reverse API call: when something happens, the provider sends a POST to your URL, so you do not have to keep asking.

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

You are waiting for a parcel.

- **Polling**: you phone the courier every ten minutes. "Has it arrived?" "No."
- **Webhook**: you leave your number, and they call when it is there.

Good, but think it through. Anyone could phone and *pretend* to be the courier (check the **signature**). They may call twice, to be sure (**remove duplicates**). If you don't answer, they try again later (**retries**). And don't keep them on the line while you unpack: say "thanks" and hang up (**answer quickly, work later**).

## How it works

```
Provider: payment succeeded
   └► POST https://you.example/webhooks/pay
      Webhook-Id: evt_91
      Webhook-Timestamp: 1767225600
      Webhook-Signature: v1,K5oZ…
      {"type":"payment.succeeded","data":{…}}
You:   verify → store → 200 within seconds → process later
```

## Receiving safely

1. **Verify the signature** on the **raw bytes**. Your URL is public; anyone can POST to it.
2. **Check the timestamp** to limit replay.
3. **Deduplicate** by event ID. Delivery is at least once, so duplicates are certain.
4. **Answer quickly.** Queue the work. If you take 30 seconds, the provider times out and sends it again.
5. **Do not trust the order.** `subscription.updated` may arrive before `subscription.created`. Fetch the current state from the API, or compare versions.

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhook(secret: Buffer, h: { id: string; ts: string; sig: string }, raw: Buffer): boolean {
  if (Math.abs(Date.now() / 1000 - Number(h.ts)) > 300) return false;
  const mac = createHmac("sha256", secret).update(`${h.id}.${h.ts}.`).update(raw).digest();
  return h.sig.split(" ").some((part) => {                 // several signatures allow secret rotation
    const [version, value] = part.split(",");
    const given = Buffer.from(value ?? "", "base64");
    return version === "v1" && given.length === mac.length && timingSafeEqual(given, mac);
  });
}
```

This follows the Standard Webhooks convention. Other providers use their own formats.

## Sending reliably

- Write the event in the **same transaction** as the change (the outbox pattern, Module 06), and let a worker deliver it.
- Retry with exponential backoff for a day or more, then disable the endpoint and tell the customer.
- Isolate customers. One dead endpoint must not delay everyone else's events.
- Provide a delivery log and a "resend" button. Developers will need both.

**SSRF risk:** customers choose the URL you call. `http://169.254.169.254/` is a cloud metadata service that can hand out your credentials. Resolve the host, refuse private ranges, connect to the address you checked, and do not follow redirects. Better still, send through an isolated egress proxy (Module 08).

## In production

- Keep the raw body, headers and result of each delivery for some weeks. You will need them for debugging and for replays.
- Alert when **no** events arrive for an unusual time. Silence is the typical failure.
- Subscribe only to the event types you use.
- Use different secrets for test and live, and practise rotating them.

## Common mistakes

- Parsing JSON, then hashing the re-serialised version.
- Returning 200 before saving the event. A crash then loses it for good.
- Relying on webhooks alone. Run a periodic reconciliation, because some will be missed.

## Advantages and disadvantages

**Advantages**

- You learn about events within seconds, without constant polling.
- Any system that can receive HTTP can take part.

**Disadvantages**

- You need a public, always-available endpoint.
- Duplicates, wrong order and missed deliveries are normal and must be handled.
- Testing locally needs a tunnel.

## When to use it, and when not

**Use it when**

- Events from another company: payments, deliveries, Git pushes, forms.
- Letting customers connect their own systems to yours.

**Avoid it when**

- Between your own services: a message queue is more reliable.
- When you must never miss anything: combine it with reconciliation.

## Interview questions

**Webhooks or polling?** Webhooks are timely and cheap but need a public endpoint and careful handling. Polling is simple and self-healing. Serious integrations use webhooks plus a slow reconciliation poll.

**How do you handle a duplicate `payment.succeeded`?** A unique constraint on the event ID, written in the same transaction as its effect.

## Exercises

1. Write the handler with a `webhook_events` table.
2. Your endpoint was down for two days. How do you recover?

<details><summary>Answers</summary>

1. `INSERT … ON CONFLICT DO NOTHING`; zero rows means a duplicate, so return 200; otherwise queue it.
2. Use the provider's event list API from your last processed time, and feed those events through the same idempotent handler.
</details>

## Summary

A webhook is a POST sent to you when something happens. Verify the signature on the raw bytes, check the timestamp, store the event under its unique ID, answer 2xx quickly and process later. Expect duplicates and wrong order. When sending, retry with backoff, isolate customers, and protect against SSRF.

## Quiz

1. What do you verify the signature against?
2. How long should a handler take to answer?
3. How do you handle duplicates?
4. Are webhooks delivered in order?
5. Which attack threatens the sender of webhooks?

<details><summary>Quiz answers</summary>

1. The raw request bytes.
2. As short as possible: store the event, answer, work later.
3. A unique constraint on the event ID.
4. Not reliably.
5. SSRF: a customer enters an internal address.

</details>

## Runnable code

- [code/webhooks.ts](code/webhooks.ts): A sender with retries and a receiver that survives forged, old, duplicate and out-of-order events

---

← [Server-Sent Events](../09-server-sent-events/) · [Module index](../) →

# Webhooks — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a webhook?
2. How does it differ from polling?
3. How do you know a webhook is genuine?

## Intermediate

4. How do you handle duplicates?
5. Why answer before processing?
6. How do you handle wrong order?

## Advanced

7. Design a reliable webhook sender.
8. How do you prevent SSRF?
9. Webhooks or a message queue?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An HTTP request a service sends to your URL when an event happens.

**2.** The provider contacts you, so you do not have to ask repeatedly.

**3.** By its HMAC signature, made with a shared secret.

**4.** Store the event ID with a unique constraint, in the same transaction as the effect.

**5.** Senders have short timeouts. Slow answers lead to retries and duplicates.

**6.** Compare versions or timestamps, or fetch the current state.

**7.** Outbox in the same transaction, workers with a queue per customer, signed requests, timeouts, exponential backoff with jitter, disabling after repeated failure, logs and manual resend.

**8.** Send through an isolated egress proxy, check the resolved address, refuse private ranges and do not follow redirects.

**9.** Webhooks across company borders. A queue inside your own system, since it stores messages and handles backpressure.

</details>

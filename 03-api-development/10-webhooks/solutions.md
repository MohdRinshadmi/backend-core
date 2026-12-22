# Webhooks — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Deliveries exceed events, because failures are repeated. Each event takes effect once.

**2.** The event is already handled. An error would only cause more deliveries.

**3.** Break it whenever spacing, key order or number format differ from the original bytes.

## B. Build

**4.** Use a tunnel, set a secret, and verify `X-Hub-Signature-256`, which is `sha256=` plus a hex HMAC of the raw body.

**5.** Accept signatures made with either the old or the new secret for a while, as the code's loop over several signatures does.

**6.** `UPDATE … SET status = $1, version = $2 WHERE id = $3 AND version < $2`. Older events change nothing.

**7.** Keep each event with its delivery attempts. Resending uses the same event ID, so the receiver can recognise it.

## C. Reason

**8.** Ask the provider's event list API for everything since the last event you processed, and run it through the same idempotent handler.

**9.** Your server calls the cloud's metadata service, and any response shown in the delivery log may contain credentials.

**10.** With one shared queue, everybody waits. Use a queue or concurrency limit per customer, and a short timeout.

# Webhooks — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Webhook sender as a product
Endpoints, secrets, event choice, retries over 24 hours, delivery log, resend button, automatic disabling.

## 2. SSRF-safe client
Refuse private, loopback and link-local addresses, for IPv4 and IPv6, including names that resolve to them, and changes between check and connection (DNS rebinding).

**Hint:** pass a custom `lookup` to `http.request`, and check the address actually used.

## 3. Reconciliation
Every night, compare your payments with the provider's list. Repair differences through the same handler as the webhooks.

## 4. Break the receiver
Send duplicates, wrong order, an old timestamp, a bad signature, 10 MB, and a crash after the answer. Your data must stay correct.

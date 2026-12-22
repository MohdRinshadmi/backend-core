# Topic 10 — API Keys and Service Authentication

> Programs need identity too. The question is how a service proves itself without a secret sitting around for years.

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

How does a **delivery company** prove itself at a warehouse?

- **API key**: the driver says a password at the gate. Anyone who hears it can come tomorrow.
- **HMAC signature**: the driver hands over a form sealed with a secret stamp, with today's date. The stamp itself never leaves the office.
- **Client credentials**: the driver shows company papers at the security office and receives a badge for one hour.
- **mTLS**: driver and gate guard show each other official ID cards.
- **Workload identity**: the driver works on site. The building recognises them, with no card to lose.

## The options

| Method | How it proves identity | Good for |
|---|---|---|
| API key | Sends a secret string | Public developer APIs |
| HMAC signature | Signs the request, never sends the secret | Webhooks, AWS-style APIs |
| OAuth client credentials | Swaps a secret for a short token | Partner integrations |
| mTLS | Client certificate in the TLS handshake | Service mesh, banking |
| Workload identity | The platform vouches for the workload | Cloud and Kubernetes: no stored secret |

Prefer the lowest row that is practical. A secret that does not exist cannot leak.

## Designing API keys

```
acme_live_4f9Kq2…Zx81
└ brand ┘└env┘└ 32 random bytes ┘
```

- **Prefix** it, so leaked keys can be recognised by secret scanners and by people.
- Show it **once**. Store `sha256(key)` plus the first few characters for display. A fast hash is fine, because the key is random and cannot be guessed.
- Allow **several keys at a time** so customers can rotate without downtime.
- Give each key scopes, an optional expiry, and a last-used time so dead keys can be found.
- Accept it in a header, never in the URL.

A key identifies the **project**, not a person. Do not use one where you need to know which user acted.

## Signing requests

The client signs the parts that matter, plus a timestamp:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

const sign = (secret: string, ts: string, method: string, path: string, body: string) =>
  createHmac("sha256", secret).update([ts, method, path, body].join("\n")).digest("hex");

function verify(secret: string, h: { ts: string; sig: string }, method: string, path: string, body: string) {
  if (Math.abs(Date.now() / 1000 - Number(h.ts)) > 300) return false;       // limits replay
  const expected = Buffer.from(sign(secret, h.ts, method, path, body));
  const actual = Buffer.from(h.sig);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
```

A captured request cannot be altered, and expires in five minutes. For complete replay protection, also store seen nonces.

## In production

- Inside a cluster, do not assume the network is safe. One compromised pod should not be able to impersonate every service.
- In CI, use OIDC federation to your cloud instead of storing cloud keys as CI secrets.
- Plan for leaks: detection, one-click revocation, and an audit log of what the key did.

## Common mistakes

- Secrets in Git. Deleting the file is not enough, because history keeps it. Rotate the key.
- One shared key for all internal services. You cannot tell who called or revoke just one.
- Shipping a secret key in a mobile app or frontend bundle.

## Advantages and disadvantages

**Advantages**

- Each caller can be identified, limited and revoked on its own.
- Request signatures also prove that nothing was changed on the way.

**Disadvantages**

- Long-lived secrets leak: in Git, logs, chat messages and laptops.
- Rotation is work, so it tends not to happen.

## When to use it, and when not

**Use it when**

- **API key**: public developer API, easy start.
- **HMAC**: webhooks, and requests that must not be altered.
- **Client credentials**: partners and several services with one issuer.
- **mTLS or workload identity**: your own infrastructure.

**Avoid it when**

- Do not use an API key to identify a *person*.
- Do not put any secret in a browser or mobile app.

## Interview questions

**Why hash an API key with SHA-256 but a password with Argon2?** Slow hashing compensates for low entropy. A 256-bit random key cannot be guessed at any speed, and it is checked on every request.

**What does mTLS not give you?** Authorization. You know which service is calling, not whether it may call this endpoint.

## Exercises

1. Design a zero-downtime key rotation for customers.
2. Your HMAC verification fails only for some requests from one client. What do you suspect?

<details><summary>Answers</summary>

1. Create key 2 → customer deploys it → watch key 1's last-used time → revoke key 1.
2. The body was parsed and re-serialised before hashing. Verify the raw bytes. Clock skew is the next suspect.
</details>

## Summary

Services need their own identity. Give API keys a prefix, show them once, store only the hash, and allow two at a time for rotation. Sign requests with a timestamp when integrity matters. Wherever the platform can vouch for a workload, use that and have no stored secret at all.

## Quiz

1. How should API keys be stored?
2. What does an HMAC signature prove?
3. Why include a timestamp in the signature?
4. What does mTLS add to TLS?
5. A key was committed to Git. What is the first step?

<details><summary>Quiz answers</summary>

1. As a hash, with a short visible prefix.
2. The sender knows the secret, and the message is unchanged.
3. To limit replay.
4. The client proves its identity with a certificate.
5. Revoke and replace it.

</details>

## Runnable code

- [code/api-keys.ts](code/api-keys.ts): API keys that are hashed, scoped and rotated, and signed requests that resist tampering and replay

---

← [Single Sign-On](../09-single-sign-on/) · [RBAC, ABAC and ReBAC](../11-access-control-models/) →

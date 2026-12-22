# Topic 04 — JSON Web Tokens

> A JWT is a signed JSON object in a URL-safe string. Anyone can read it. Only the key holder can create it.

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

A JWT is a **sealed letter in a transparent envelope**. Everyone who handles it can read the contents. The wax seal proves who wrote it and shows any change. Only the king owns the stamp (private key), but anyone can compare the seal with the published picture (public key).

So: never write a secret inside, always check the seal, and check that the letter is addressed to **you**. A genuine letter from the king to the baker does not entitle you to open the treasury.

## Structure

```
eyJhbGciOiJIUzI1NiJ9 . eyJzdWIiOiI0MiJ9 . kX9f…
       header              payload          signature

header    = { "alg": "ES256", "kid": "2026-01", "typ": "JWT" }
payload   = { "iss": "https://auth.x.io", "sub": "42", "aud": "api", "exp": 1767225600 }
signature = sign(base64url(header) + "." + base64url(payload), key)
```

Base64url is an **encoding**, not encryption. Never put private data in the payload.

## Claims to check

| Claim | Meaning | If you skip it |
|---|---|---|
| `exp` | Expires at | Stolen tokens work for ever |
| `iss` | Issuer | Another issuer's tokens are accepted |
| `aud` | Intended audience | A token for the blog works on the payment API |
| `nbf`, `iat` | Not before, issued at | Minor |
| `sub` | The user | |
| `jti` | Unique ID | No replay detection or denylist |

Allow around 30–60 seconds of clock difference.

## Symmetric or asymmetric?

- **HS256**: one shared secret signs and verifies. Every verifier can also forge. Use it only when one service does both.
- **RS256, ES256, EdDSA**: a private key signs, a public key verifies. Publish public keys at a **JWKS** URL and pick by `kid`. Use this for anything with more than one service.

**Key rotation:** publish the new key, wait for caches to refresh, start signing with it, then remove the old key after the longest token lifetime has passed.

## Classic attacks

1. **`alg: none`**: the attacker removes the signature and says none is needed. Careless libraries agreed.
2. **Algorithm confusion**: the server expects RS256. The attacker signs with HS256, using the *public* key as the HMAC secret. A verifier that trusts the header's `alg` accepts it.
3. **Weak HS256 secret**: it can be brute-forced offline. Use 32 or more random bytes.
4. **`kid` injection**: using `kid` in a file path or SQL query.

Attacks 1 and 2 share one fix: **the server decides the algorithm, not the token**.

## In production

- Use a maintained library such as `jose`. The code here exists to teach.
- Keep access tokens to 5–15 minutes and pair them with refresh tokens.
- Keep the payload small. It is sent on every request.

## Common mistakes

- Calling `decode()` where `verify()` was meant. Decoding checks nothing.
- Verifying the signature but not `aud` and `iss`.
- Putting private data in the payload because "it is encoded".
- Using a JWT as a session and discovering later that logging out does not end it.

## Advantages and disadvantages

**Advantages**

- Any service with the public key can check it, with no central call.
- Standard, with libraries in every language.
- Carries identity and context between services.

**Disadvantages**

- Cannot be recalled before expiry.
- Readable by anyone who gets it.
- Many options, and a history of libraries using them unsafely.

## When to use it, and when not

**Use it when**

- Short-lived access tokens between services.
- ID tokens in OpenID Connect.
- One-off signed links with an expiry.

**Avoid it when**

- Long-lived browser sessions.
- Carrying private data (unless encrypted as JWE).
- Large sets of permissions: the token grows on every request.

## Interview questions

**Can a user change their role inside a JWT?** They can edit it, but the signature no longer matches.

**JWS or JWE?** JWS is signed and readable; nearly everyone means this by "JWT". JWE is encrypted.

## Exercises

1. Paste a token from the script into a base64 decoder. What can you read?
2. Remove the algorithm check from `verify` and forge a token with `alg: none`.

<details><summary>Answers</summary>

1. The whole header and payload.
2. With no check, a verifier that branches on `header.alg` would skip verification altogether.
</details>

## Summary

A JWT is `header.payload.signature`, base64url-encoded and signed, not encrypted. Verify the signature with an algorithm **you** chose, then `exp`, `iss` and `aud`, and only then read the claims. Use asymmetric keys across services, rotate them through `kid` and a JWKS, and keep lifetimes to minutes.

## Quiz

1. Is the payload encrypted?
2. Who should choose the algorithm, the token or the server?
3. What does `aud` prevent?
4. Which key verifies an ES256 signature?
5. What does `kid` identify?

<details><summary>Quiz answers</summary>

1. No, only encoded and signed.
2. The server.
3. Using a token meant for one service at another.
4. The public key.
5. Which key signed the token.

</details>

## Runnable code

- [code/jwt.ts](code/jwt.ts): ES256 signing and checking from scratch, key rotation, and five attacks that must fail

---

← [Sessions vs Tokens](../03-sessions-vs-tokens/) · [Refresh Tokens](../05-refresh-tokens/) →

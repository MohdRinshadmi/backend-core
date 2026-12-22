# Topic 08 — MFA and Passkeys

> A second factor means a stolen password is not enough. A passkey removes the password.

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

- **Password**: a secret word. Anyone who overhears it can use it.
- **TOTP**: two watches set to the same secret rhythm. Every 30 seconds both show a new number. But a trickster can still phone and ask, "What does your watch say?", and use it at once.
- **Passkey**: a guard dog that recognises your home by smell. It answers only at the right door. A perfect copy of your house fools *you*, but not the dog, and there is no word for a trickster to ask for.

## The options, weakest to strongest

| Method | Resists password theft | Resists phishing | Notes |
|---|---|---|---|
| SMS code | yes | no | SIM swapping. Better than nothing |
| TOTP app | yes | no | Works offline; the user can be tricked into typing it |
| Push approval | yes | partly | "MFA fatigue"; add number matching |
| Security key, passkey | yes | **yes** | The browser checks the domain, not the human |

## How TOTP works

Server and phone share a secret from the QR code. Both compute:

```
counter = floor(unixTime / 30)
hmac    = HMAC-SHA1(secret, counter as 8 bytes)
offset  = last 4 bits of hmac
code    = (31 bits starting at offset) mod 1,000,000
```

Nothing is sent to the phone. Both simply know the time. The server accepts one step either side for clock drift.

**Do not skip these:** encrypt the secret at rest (you need the original, so it cannot be hashed); remember the last accepted counter so a code cannot be used twice; limit attempts, because there are only a million codes.

## How passkeys work

```
Register: the device creates a key pair for "bank.com"; the server stores the PUBLIC key
Login:    server sends a random challenge
          device: user unlocks with fingerprint → signs challenge + origin
          server: verifies signature, challenge and origin
```

- On `bank-secure-login.com` the browser finds no passkey for that domain. There is nothing for the user to type, so there is nothing to phish.
- The server holds only public keys, so a database leak reveals no usable credentials.
- The standard is **WebAuthn** with FIDO2. Synced passkeys are backed up by the platform; hardware-bound ones are not.

## In production

- **Recovery is the real attack surface.** If support will disable MFA on request, attackers will phone support. Give out single-use recovery codes, store them hashed, and encourage a second passkey.
- Use **step-up authentication**: ask for a factor again before changing email, payout details or MFA settings.
- Notify users by email when a factor is added or removed.

## Common mistakes

- Creating the full session after the password and *then* asking for the code. Keep a limited "password passed" state until the second factor succeeds.
- No rate limit on the code form.

## Advantages and disadvantages

**Advantages**

- A stolen or reused password alone is no longer enough.
- Passkeys cannot be phished and leave nothing valuable in your database.
- TOTP needs no network, no phone company and no per-message cost.

**Disadvantages**

- Extra friction, and people lose phones.
- Recovery becomes the weakest point.
- SMS and TOTP can still be phished in real time.

## When to use it, and when not

**Use it when**

- Always for administrators, staff and anything involving money.
- Offer it to everyone, and prefer passkeys.

**Avoid it when**

- Do not ask at every click. Ask at login on a new device and before sensitive changes.
- Avoid SMS when a better choice exists, though it is still better than nothing.

## Interview questions

**Why can a TOTP code be phished but not a passkey?** A human can be fooled into copying a code to a fake site, which relays it at once. A passkey signature includes the origin, which the browser supplies.

**Is a passkey one factor or two?** Usually two: possession of the device plus the biometric or PIN that unlocks it.

## Exercises

1. Run the script, add the secret to an authenticator app, and compare.
2. How long would guessing a TOTP take at 10 attempts per second, with 3 codes valid at any moment?

<details><summary>Answers</summary>

1. The codes should match; if not, check the clock.
2. Each attempt succeeds with probability 3 in 1,000,000, so about 333,000 attempts on average, or 9 hours. Hence the rate limit.
</details>

## Summary

MFA combines factors of different kinds. TOTP derives a six-digit code from a shared secret and the time; it can be phished. Passkeys use a key pair bound to the website's domain, so they cannot. Plan recovery as carefully as login, and ask again before sensitive actions.

## Quiz

1. What two inputs does TOTP use?
2. Why can a passkey not be phished?
3. What does the server store for a passkey?
4. Why remember the last TOTP counter used?
5. What is step-up authentication?

<details><summary>Quiz answers</summary>

1. A shared secret and the current time.
2. The signature is bound to the real site's origin.
3. A public key.
4. To stop the same code being used twice.
5. Asking for a factor again before a sensitive action.

</details>

## Runnable code

- [code/totp.ts](code/totp.ts): TOTP from scratch, checked against the RFC's published values, with replay protection and clock drift

---

← [OpenID Connect](../07-openid-connect/) · [Single Sign-On](../09-single-sign-on/) →

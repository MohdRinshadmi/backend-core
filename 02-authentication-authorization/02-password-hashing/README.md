# Topic 02 — Password Hashing

> Never store passwords. Store the output of a slow, salted, one-way function, so that a stolen database does not become a stolen set of logins.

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

A hash is like **turning a cow into a burger**: easy in one direction, impossible in the other. To check a password you make a new burger from what was typed and compare the two.

- **Salt** is a different secret sauce for each customer, so identical cows make different burgers, and nobody can prepare a catalogue of burgers in advance.
- **Slowness** is a kitchen that takes 100 ms per burger. One customer does not notice. A thief who must try ten billion cows gives up.

## Why ordinary hashes fail

SHA-256 is designed to be fast. A single GPU computes billions per second, so an attacker with your table tries every common password almost instantly. Password hashes are **deliberately slow** and, in modern designs, **memory-hard**, which removes most of the GPU's advantage.

| Function | Notes |
|---|---|
| **Argon2id** | First choice for new systems. Tunable memory and time |
| **scrypt** | Memory-hard, built into Node |
| **bcrypt** | Old and solid. Silently ignores input past 72 bytes |
| PBKDF2 | Not memory-hard. Used where FIPS compliance requires it |
| SHA-256, MD5 | Never for passwords |

## Salt and pepper

- **Salt**: random per user, stored beside the hash. Two users with the same password get different hashes, and precomputed tables become useless.
- **Pepper**: one secret shared by all, stored **outside** the database (a KMS or environment secret). A leaked database alone cannot be cracked. The cost is difficult rotation.

The stored string includes the algorithm and parameters, so you can raise the cost later: `scrypt$16384$8$1$<salt>$<hash>`.

## Upgrading without a reset

You can only rehash when you have the plaintext, which is at login:

```
verify with old parameters → success → parameters outdated? → rehash and save
```

## In production

- Tune so that one hash takes roughly 50–250 ms on your hardware. Re-check yearly.
- Hashing is expensive for you too, so it is a denial-of-service lever. Rate limit login by account **and** by IP.
- Follow current NIST guidance: minimum length over composition rules, allow pasting and long passphrases, no forced periodic changes, and reject passwords known from breaches (the Have I Been Pwned range API never sees the full hash).
- Give the same response and similar timing for "no such user" and "wrong password". Hash a dummy value when the user does not exist.

## Password reset

Generate 32 random bytes, email the token, store only its **hash**, expire it within an hour, and make it single-use. After a reset, revoke all sessions. Always reply "if that account exists, we sent an email".

## Common mistakes

- Comparing hashes with `===`. Use a constant-time comparison.
- One global salt, which is not a salt.
- Encrypting passwords. Encryption is reversible by whoever has the key.
- `scryptSync` in a request handler. It blocks every other request.

## Advantages and disadvantages

**Advantages**

- A stolen database does not immediately reveal passwords.
- The cost can be raised over the years as hardware gets faster.

**Disadvantages**

- Costs CPU and memory on each login, which attackers can abuse.
- Cannot save users who choose `123456` or reuse a leaked password.

## When to use it, and when not

**Use it when**

- For every secret chosen by a human: passwords, PINs, recovery answers.

**Avoid it when**

- Long random tokens and API keys: a fast hash is enough.
- File checksums: use SHA-256.
- Data you need to read again: encrypt it instead.
- If you can avoid passwords altogether: use passkeys or a login provider.

## Interview questions

**The salt is stored next to the hash. Does that not defeat it?** No. It is not secret. It forces the attacker to attack each user separately.

**What protects users whose password is already in a breach list?** Neither salt nor slowness. Block breached passwords, add MFA, and detect credential stuffing.

## Exercises

1. Run the script and find the `N` that takes about 100 ms on your machine.
2. You inherit a table of unsalted MD5 hashes. Secure it today, without asking users to log in.

<details><summary>Answers</summary>

1. Time roughly doubles whenever `N` doubles.
2. Wrap them: store `scrypt(md5)` for every row now. At next login verify `scrypt(md5(password))`, then replace it with `scrypt(password)`.
</details>

## Summary

Store `algorithm + parameters + salt + hash`, using Argon2id, scrypt or bcrypt with a cost around 50–250 ms. The salt is random per user and not secret. Verify in constant time, upgrade old hashes at login, rate limit attempts, and reject passwords known from breaches.

## Quiz

1. Why not SHA-256 for passwords?
2. Must the salt be secret?
3. What does a pepper add?
4. When can you upgrade an old hash?
5. Is encryption suitable for passwords?

<details><summary>Quiz answers</summary>

1. It is far too fast to compute.
2. No, only unique for each user.
3. A secret kept outside the database.
4. At login, when you have the plaintext.
5. No. Whoever has the key can reverse it.

</details>

## Runnable code

- [code/password.ts](code/password.ts): scrypt with versioned parameters, constant-time checks, equal timing for unknown users, and upgrade at login

---

← [Authentication vs Authorization](../01-authn-vs-authz/) · [Sessions vs Tokens](../03-sessions-vs-tokens/) →

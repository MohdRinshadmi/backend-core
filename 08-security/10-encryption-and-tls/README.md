# Topic 10 — Encryption and TLS in Practice

> Do not invent cryptography. But know which building block you need, and which mistakes make it worthless.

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

A **sealed envelope with an address**.

Encryption is the opaque paper: nobody can read the letter. But someone could open the envelope, exchange the sheet and close it again. Only the **seal** shows that (**authentication**, the "G" in GCM).

On the seal is written "for Ada's file, page 3". Whoever sticks the envelope into Bob's file is noticed, even though it is unbroken (**additional data**).

In an office with a million files, every file gets its own small key, and all the small keys are in a key cabinet. If the cabinet is to get a new lock, you only re-sort small keys and not a million files (**envelope encryption**).

## Which building block for what?

| I want to … | Building block | Not |
|---|---|---|
| Store passwords | Argon2id, scrypt, bcrypt (Module 02, Topic 02) | Encryption, SHA-256 |
| Store data so that I can read it again | AES-256-GCM, XChaCha20-Poly1305 | AES without a tag, ECB |
| Prove that a message is unchanged and from us | HMAC-SHA-256 | Plain SHA-256 |
| Prove it to others who do not have the key | Signature: Ed25519 | HMAC |
| Compare whether files are the same | SHA-256 | MD5 |
| Random values | `crypto.randomBytes`, `randomUUID` | `Math.random` |
| Secure the connection | TLS 1.3 | Anything of your own |

Encoding is not encryption. Base64 can be read by anyone.

## Encrypting data

```ts
const nonce = randomBytes(12);                              // new for every single encryption
const c = createCipheriv("aes-256-gcm", key, nonce).setAAD(Buffer.from("customer:1:iban"));
const body = Buffer.concat([c.update(plain), c.final()]);
store(Buffer.concat([nonce, c.getAuthTag(), body]));        // the nonce is not secret
```

Three properties together make it safe:

1. **Authenticated.** The tag reveals every change. Without it an attacker can change content *without knowing the key*. In the script, `pay 0100` becomes `pay 9100`.
2. **A new nonce each time.** If it is repeated with the same key, whoever knows one text can calculate the other. The script does it.
3. **Context** (AAD). It is not encrypted but included in the tag. So Ada's value cannot be copied into Bob's row.

And never **ECB**: equal blocks give equal results, so patterns remain visible.

## Where does the key live?

Encrypting moves the problem. Whoever has the data *and* the key has everything. If the key lies beside the data in the same database or in the same backup, nothing has been gained.

**Envelope encryption** is the usual solution:

```
main key (in the KMS, never leaves it)
   └─ encrypts ─► data key (one per record, customer or file)
                     └─ encrypts ─► the data
```

- **Changing the main key is cheap.** Only the small data keys are rewritten. In the script that is 60 bytes instead of a million.
- **Deleting by destroying a key.** Without the key, the data in every old backup is worthless too.
- The KMS logs each use.

Store a **version** with every value (`v: 2`). Without it, you can never change key or algorithm.

## Which layer protects against what?

| Encrypted | Protects against | Does not protect against |
|---|---|---|
| Disk | A stolen disk | Everything while the server is running |
| Database, backups | A lost backup | SQL injection |
| Single fields in the application | Injection, curious administrators, dumps | A taken-over application |
| End to end | The operator too | A taken-over device |
| TLS | Reading along on the way | Both ends |

Field encryption costs: no sorting, no `LIKE`. For an exact search, store a **keyed fingerprint** (HMAC) beside it. It must be an HMAC. Anyone can try out a plain hash of all telephone numbers within minutes.

## TLS beyond the basics

The handshake is in Module 01, Topic 02. In operation, these matter:

- **Versions:** 1.3, with 1.2 for older clients. Switch off everything below.
- **Never switch off the check.** `rejectUnauthorized: false` encrypts the connection with *whoever* happens to answer. The script shows it. For your own CA use `ca`.
- **Inside as well.** Database, Redis and queue connections also run through networks. Note PostgreSQL's `sslmode=require`: it encrypts, but does not check the certificate. `verify-full` does.
- **mTLS:** the client shows a certificate too. Good between services, with automatic issuing (service mesh, SPIFFE).
- **Renewal must be automatic.** The permitted lifetime of public certificates is being shortened step by step, down to 47 days in 2029. By hand that is no longer possible.
- **Post-quantum:** traffic recorded today could be decrypted in the future. TLS 1.3 therefore has a hybrid key exchange (`X25519MLKEM768`), which current browsers and OpenSSL 3.5 already use. Mostly, updating is all you have to do.

## In production

- Use a high-level library (Tink, libsodium) rather than assembling it yourself.
- Get the algorithm and key from the stored version, and never from the attacker's input (compare `alg: none` with JWT).
- Compare MACs with `timingSafeEqual`.
- Practise changing a key before you have to.

## Common mistakes

- Key in the code or in the same database.
- A fixed nonce, or one that starts at zero again after a restart.
- `createCipheriv` with a password as the key. A password first needs scrypt.
- Encrypting what should not be stored at all. The safest data is the data you do not have.

## Advantages and disadvantages

**Advantages**

- A lost backup or a dump is not a catastrophe.
- Targeted deletion becomes possible by destroying keys.

**Disadvantages**

- Searching and sorting are limited.
- If the key is lost, the data is gone for ever.

## When to use it, and when not

**Use it when**

- TLS: always. Disk and backup: always. Fields: health data, bank details, access tokens of other services.

**Avoid it when**

- Passwords: these are hashed.
- As a reply to "users can see foreign data". That is a question of access control (Topic 08).

## Interview questions

**What does GCM offer over CBC or CTR?** It also authenticates. Changes are noticed when decrypting, and without an additional MAC.

**What is envelope encryption?** Data is encrypted with its own key, and that key with a main key from the KMS. That makes changing keys cheap, and the main key never leaves the KMS.

## Exercises

1. A table has the columns `iban_encrypted` and `key`. What do you think of it?
2. Two values in the database are identical, although AES-GCM was used. What does that tell you?

<details><summary>Answers</summary>

1. Useless. Whoever reads the table has both.
2. The nonce is being repeated. That is a serious mistake, because the texts can be calculated from each other.
</details>

## Summary

Pick the building block by the goal: slow hash for passwords, AES-GCM for data, HMAC or a signature for authenticity, and TLS for the way. A new nonce each time, context in the tag, and a version beside each value. Keys belong in a KMS, separate from the data, with envelope encryption for cheap changes. Never switch off the check of certificates.

## Quiz

1. Why is encryption without authentication dangerous?
2. What happens if a nonce repeats with GCM?
3. What is AAD for?
4. Why a HMAC and not a hash for searching?
5. What does `rejectUnauthorized: false` do?

<details><summary>Quiz answers</summary>

1. Content can be changed in a targeted way, without knowing the key.
2. The difference of the two texts becomes visible. Whoever knows one can calculate the other.
3. It ties the encrypted value to its place, without encrypting the context itself.
4. A hash of few possible values can be tried out by anyone. An HMAC needs the key.
5. It accepts every certificate. Encrypted, but possibly with the attacker.

</details>

## Runnable code

- [code/encryption.ts](code/encryption.ts): AES-GCM with context, three classic mistakes, envelope encryption with a change of key, searching encrypted data, and mTLS

---

← [Dangerous Input](../09-dangerous-input/) · [Secrets Management](../11-secrets/) →

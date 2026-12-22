# API Keys and Service Authentication — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an API key?
2. Where do you send it?
3. How does service authentication differ from user authentication?

## Intermediate

4. How do you store API keys?
5. How does HMAC authentication work?
6. How do you rotate a secret without downtime?

## Advanced

7. What is workload identity?
8. What does zero trust mean for internal calls?
9. API key or OAuth client credentials for partners?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A secret string that identifies a calling application.

**2.** In a header, never in the URL.

**3.** No human is present, so no password prompt or MFA. Identity must come from a key, a certificate or the platform.

**4.** Hash them with SHA-256, and keep a short prefix so users can recognise them. They are random, so a slow hash is unnecessary.

**5.** The client signs the request with a shared secret; the server calculates the same signature and compares in constant time.

**6.** Accept two at once: add the new one, move clients, then remove the old one.

**7.** The platform gives a running workload short-lived, signed proof of what it is, which is exchanged for access. Nothing secret is stored.

**8.** The network location gives no trust. Every call is authenticated, authorized and encrypted.

**9.** Client credentials give short-lived, scoped tokens and one place to revoke. API keys are simpler to start with. Large partners usually prefer OAuth.

</details>

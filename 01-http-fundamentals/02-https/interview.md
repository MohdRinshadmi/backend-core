# HTTPS — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between HTTP and HTTPS?
2. What is a certificate?
3. Why are both symmetric and asymmetric encryption used?

## Intermediate

4. How does a browser decide to trust a certificate?
5. What does HSTS fix?
6. What is TLS termination?

## Advanced

7. What is the risk of 0-RTT data in TLS 1.3?
8. How does mTLS differ from normal TLS?
9. Explain forward secrecy.

---

## Answer sketches

<details><summary>Show</summary>

**1.** HTTPS is the same protocol carried inside TLS, which adds encryption, tamper detection and proof of the server's identity.

**2.** A statement, signed by a CA, that a public key belongs to a hostname.

**3.** Asymmetric lets strangers agree on a key but is slow. Symmetric is fast but needs a shared key first.

**4.** It checks the SAN, the dates and the signatures up to a root in its trust store, and that the server can sign with the matching private key. Browsers also use certificate transparency and revocation data.

**5.** The first plain-HTTP request, which an attacker could intercept before the redirect to HTTPS.

**6.** Ending the encrypted connection at a proxy or load balancer, which then talks to the app servers itself.

**7.** It can be replayed by an attacker, so it must only carry idempotent requests.

**8.** The client also presents a certificate, so both sides are authenticated. It is common between services.

**9.** Session keys come from ephemeral Diffie–Hellman shares. The long-term key only signs, so stealing it later does not reveal past sessions.

</details>

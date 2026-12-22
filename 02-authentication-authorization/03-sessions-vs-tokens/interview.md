# Sessions vs Tokens — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between a session and a token?
2. What does stateless authentication mean?
3. Which is easier to revoke?

## Intermediate

4. Where would you store a token in a browser?
5. How do you log out a user with a JWT?
6. Do sessions prevent horizontal scaling?

## Advanced

7. Describe a design for web, mobile and 40 services.
8. What are opaque tokens and introspection?
9. What is the largest operational risk with JWTs?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A session ID refers to data on the server. A self-contained token holds signed data itself.

**2.** The server checks the credential with no per-user lookup.

**3.** The session.

**4.** In an `HttpOnly`, `Secure`, `SameSite` cookie, not `localStorage`.

**5.** Delete it on the client, revoke the refresh token, and rely on a short expiry or a denylist for the rest.

**6.** No. Keep them in a shared store, and the app servers remain stateless.

**7.** One identity provider; the web uses a BFF with sessions; mobile uses the code flow with PKCE and rotating refresh tokens; the gateway issues short internal JWTs with an audience per service.

**8.** Random strings that APIs check by asking the auth server. Revocable, at the price of a call, which is often cached briefly.

**9.** The signing key. Protect it in an HSM or KMS, rotate it routinely, and practise emergency rotation.

</details>

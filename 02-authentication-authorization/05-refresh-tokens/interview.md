# Refresh Tokens — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a refresh token for?
2. Why are access tokens short-lived?
3. Where do you store a refresh token in a browser?

## Intermediate

4. What is refresh token rotation?
5. How does it detect theft?
6. What do you do then?

## Advanced

7. How do you handle legitimate simultaneous refreshes?
8. How do you make rotation atomic?
9. How can a stolen token be made useless?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Getting new access tokens without asking the user to log in again.

**2.** Because they cannot easily be revoked, so a thief has only minutes.

**3.** In an `HttpOnly`, `Secure`, `SameSite=Strict` cookie, or on the server with the BFF pattern.

**4.** Each use returns a new token and invalidates the old one.

**5.** A token that was already used appears again, which means there are two holders.

**6.** Revoke the whole family and require a new login.

**7.** Single flight in the client and a short grace window on the server.

**8.** A conditional update, `WHERE used_at IS NULL`, so only one request can mark it used.

**9.** Bind it to a client-held key with DPoP or mTLS.

</details>

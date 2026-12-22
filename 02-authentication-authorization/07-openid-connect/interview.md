# OpenID Connect — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is OpenID Connect?
2. What is an ID token?
3. OAuth 2 or OIDC for login?

## Intermediate

4. How do you validate an ID token?
5. Why not use an access token to log someone in?
6. `state` or `nonce`?

## Advanced

7. How do you identify users across providers?
8. How does logout work in OIDC?
9. What are the risks of "Sign in with X"?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An identity layer on top of OAuth 2, which tells the app who the user is.

**2.** A signed JWT from the provider describing the login, meant for the app.

**3.** OIDC. OAuth 2 alone does not define identity.

**4.** Signature with the issuer's keys, exact `iss`, `aud` equal to my client ID, not expired, matching `nonce`.

**5.** It may have been issued to a different app, which could then impersonate the user.

**6.** `state` ties the redirect to the browser session. `nonce` ties the ID token to this request.

**7.** By `(issuer, subject)` pairs linked to an internal user ID. Never use email as the key.

**8.** Local logout ends your session. RP-initiated logout ends the provider's. Back-channel logout tells other apps. Agree on what users should expect.

**9.** Provider lockout, account takeover through careless linking, privacy, and dependency on its uptime.

</details>

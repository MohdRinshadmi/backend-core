# Topic 06 — OAuth 2

> OAuth 2 lets a user give an application limited access to their data on another service, without giving the application their password.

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

A **valet key**. You hand the car park attendant a special key that starts the car but does not open the glove box, and drives at most one mile. You do not hand over your own key ring.

- Your key ring = your password.
- The valet key = the access token: limited (scope), temporary, and you can cancel it.
- The car maker who cuts valet keys = the authorization server.
- The attendant = the client application.

## The problem it solves

A printing site wants your Google photos. The old answer was to give it your Google password: full access, for ever, revocable only by changing the password. OAuth gives it a token that can only read photos and can be withdrawn.

**It is about delegated authorization, not login.** Login is OpenID Connect, built on top (Topic 07).

## Roles

| Role | In the example |
|---|---|
| Resource owner | You |
| Client | The printing site |
| Authorization server | Google's login and consent pages |
| Resource server | The Google Photos API |

## Authorization code flow with PKCE

This is the flow to use for web, mobile and single-page apps.

```
 1. Client makes a random verifier;  challenge = BASE64URL(SHA256(verifier))
 2. Browser → auth server: /authorize?response_type=code&client_id=…&redirect_uri=…
                            &scope=photos.read&state=…&code_challenge=…&code_challenge_method=S256
 3. The user logs in and consents
 4. Browser ← redirect to redirect_uri?code=abc&state=…
 5. Client checks state, then server to server: POST /token  code=abc & code_verifier=…
 6. Auth server: SHA256(verifier) == challenge?  → access token (+ refresh token)
```

Why two steps? The browser's address bar is a leaky channel: history, logs, other apps. Only a short-lived, single-use **code** passes through it. The token travels over a direct connection.

| Parameter | Attack it stops |
|---|---|
| `state` | CSRF: an attacker making you finish *their* login |
| PKCE | A stolen code is useless without the verifier |
| Exact `redirect_uri` match | Codes being sent to an attacker's page |

## Other grants

| Grant | Use |
|---|---|
| Client credentials | Service to service; there is no user |
| Device code | TVs and CLIs: "enter this code on your phone" |
| Refresh token | Topic 05 |
| Implicit, password | Obsolete. Do not use; OAuth 2.1 removes them |

## In production

- Do not write your own authorization server. Use Keycloak, Auth0, Cognito, Entra ID or similar.
- Ask for the narrowest scopes, when they are needed.
- **A scope is not a permission.** `invoices:read` says what the *app* may do. You must still check that *this user* may read *this invoice*.
- "Public" clients (browser, mobile) cannot keep a secret. Anything shipped to a device can be extracted.

## Common mistakes

- Using an access token as proof of login. It may have been issued to a different app. Use an ID token.
- Wildcard or prefix matching of redirect URIs.
- Skipping the `state` check because "it works without it".

## Advantages and disadvantages

**Advantages**

- The app never sees the user's password.
- Access is limited by scope and time, and can be revoked per app.
- One standard used by Google, GitHub, Microsoft and thousands more.

**Disadvantages**

- Many parameters, and leaving one out opens a hole.
- Redirects are awkward to debug and test.
- Often misused as a login system, which it is not.

## When to use it, and when not

**Use it when**

- Third-party apps act on behalf of your users.
- Your mobile or web app logs in through an identity provider (with OIDC on top).
- Services call each other with client credentials.

**Avoid it when**

- One website with its own users and backend: sessions are simpler.
- Do not build your own authorization server unless identity is your product.

## Interview questions

**Why is PKCE recommended even with a client secret?** It ties the code to the browser session that began the flow, which prevents code injection.

**Authentication or authorization?** Authorization. OpenID Connect adds authentication.

## Exercises

1. Run the simulation and identify each numbered step.
2. A CLI tool needs a user to log in. Which grant?

<details><summary>Answers</summary>

1. See the comments in the file.
2. Device code, or the authorization code flow with a temporary `localhost` redirect.
</details>

## Summary

OAuth 2 gives an app limited access to a user's data without the password. The browser carries only a short-lived code; the app exchanges it for a token over a direct connection. `state` stops CSRF, PKCE makes stolen codes useless, and exact redirect URIs keep codes out of the wrong hands.

## Quiz

1. Is OAuth 2 about authentication or authorization?
2. What travels through the browser, the code or the token?
3. What does PKCE protect?
4. Which grant is for service-to-service?
5. What does `state` prevent?

<details><summary>Quiz answers</summary>

1. Authorization.
2. The code.
3. The code: it is useless without the verifier.
4. Client credentials.
5. CSRF on the callback.

</details>

## Runnable code

- [code/pkce-flow.ts](code/pkce-flow.ts): The complete code flow with PKCE, both sides in one file, and four attacks that fail

---

← [Refresh Tokens](../05-refresh-tokens/) · [OpenID Connect](../07-openid-connect/) →

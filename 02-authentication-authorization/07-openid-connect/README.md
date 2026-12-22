# Topic 07 — OpenID Connect

> OIDC adds identity to OAuth 2. OAuth says "this app may read photos". OIDC says "this user is 42, who logged in two minutes ago, and this statement was made for *your* app".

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

OAuth is a **key card** for a hotel room: it opens a door, and says nothing about who holds it.

OpenID Connect adds an **introduction letter**: "This is Ada, guest number 42. We checked her passport at 10:05. This letter is for the *restaurant*." The restaurant checks the hotel's signature, that the letter is addressed to it, and that it is recent.

Accepting a key card as an introduction is the classic mistake. Anyone could be holding it.

## What it adds

- An **ID token**: a signed JWT describing the login.
- The `openid` scope that requests it, plus `profile` and `email`.
- A `/userinfo` endpoint.
- **Discovery**: `/.well-known/openid-configuration` lists every endpoint and the JWKS URL.

```json
{
  "iss": "https://accounts.google.com",
  "sub": "110169484474386276334",
  "aud": "your-client-id",
  "exp": 1767225600, "iat": 1767222000,
  "nonce": "n-0S6_WzA2Mj",
  "email": "ada@example.com", "email_verified": true
}
```

## ID token or access token?

| | ID token | Access token |
|---|---|---|
| Audience | Your **app** | The **API** |
| Purpose | Learn who logged in | Call the API |
| Read by | The client | The resource server |
| Send it to an API? | No | Yes |

**Why an access token is not a login.** Suppose you accept any valid Google access token and ask Google whose it is. A malicious app that the victim once used can send you *its* token and log in to your site as them. The ID token's `aud` claim prevents that, because it names the app it was made for.

## Validation checklist

1. Signature, using the issuer's JWKS and the algorithm you expect.
2. `iss` is exactly the issuer you configured.
3. `aud` contains your client ID.
4. `exp` is in the future.
5. `nonce` matches the one you sent, which stops replay.

Then create **your own session**. The ID token is a one-time statement, not your session mechanism.

## Linking accounts

Identify users by **`(iss, sub)`**, never by email. Emails change and get reassigned. If you link by email automatically, require `email_verified` from a provider you trust for that domain. Otherwise an attacker registers the victim's address at a careless provider and takes over the account.

```sql
CREATE TABLE identities (
  issuer  text NOT NULL,
  subject text NOT NULL,
  user_id bigint NOT NULL REFERENCES users(id),
  PRIMARY KEY (issuer, subject)
);
```

## In production

- Use a certified library such as `openid-client`.
- Cache the JWKS, and refetch when an unknown `kid` appears, with a rate limit.
- Logging out of your app does not log the user out of the provider. Decide which you want and say so in the UI.
- Offer more than one way in. If a provider suspends the user, they are locked out of your product as well.

## Common mistakes

- Sending the ID token to your API as if it were an access token.
- Using the email address as the user's key.
- Trusting an ID token sent by the browser without checking signature, `aud` and `nonce`.
- Treating `email_verified: false` like a verified address.

## Advantages and disadvantages

**Advantages**

- No passwords for you to store, reset or leak.
- The provider supplies MFA, recovery and abuse detection.
- One standard for all providers, with automatic discovery.

**Disadvantages**

- You depend on the provider's uptime and account decisions.
- Linking accounts safely is harder than it looks.
- The provider learns when users log in to your app.

## When to use it, and when not

**Use it when**

- "Sign in with …" for consumers, company SSO for businesses, and one login for your own group of apps.

**Avoid it when**

- When you only need API access and not identity: plain OAuth 2 is enough.
- When users cannot or will not have an account with a provider: offer passkeys or email too.

## Interview questions

**How does "Sign in with Google" work?** The OAuth code flow with PKCE and the `openid` scope, then ID token validation, then a local session.

**`state` or `nonce`?** `state` protects the redirect from CSRF. `nonce` binds the ID token to this login attempt.

## Exercises

1. Open `https://accounts.google.com/.well-known/openid-configuration`. Find the JWKS URL and supported scopes.
2. A user signed up with a password, then uses "Sign in with Google" with the same email. What should happen?

<details><summary>Answers</summary>

1. `jwks_uri` and `scopes_supported`.
2. Ask them to prove control of the existing account (password or email link) before linking, unless both sides verified the email.
</details>

## Summary

OIDC is OAuth 2 plus an **ID token**: a signed JWT saying who logged in, when, and for which app. Validate signature, `iss`, `aud`, `exp` and `nonce`, then create your own session. Identify users by `(iss, sub)`, never by email alone.

## Quiz

1. Which scope turns OAuth into OIDC?
2. Who is the audience of an ID token?
3. Which claims identify a user permanently?
4. What does `nonce` prevent?
5. Should you send an ID token to an API?

<details><summary>Quiz answers</summary>

1. `openid`.
2. The client app.
3. `iss` together with `sub`.
4. Replay of an ID token from another login.
5. No. APIs take access tokens.

</details>

## Runnable code

- [code/id-token.ts](code/id-token.ts): Full ID token validation, five bad tokens refused, and account matching that resists email takeover

---

← [OAuth 2](../06-oauth2/) · [MFA and Passkeys](../08-mfa-and-passkeys/) →

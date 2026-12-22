# Topic 09 — Single Sign-On

> SSO means one login, at one identity provider, gives access to many applications. Companies buy it because it makes access revocable in one place.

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

A **theme park wristband**. You show your ticket and ID once, at the main gate (the identity provider), and receive a band. Each ride (application) looks at the band and lets you on, without asking for your ticket again.

If the park cancels your band, no ride accepts you from then on. But you are still sitting in the roller coaster you boarded a minute ago: that ride's own session must end too.

## How it works

```
User → App A → no session → redirect to IdP → login → back with proof → App A session
User → App B → no session → redirect to IdP → already logged in → back with proof → App B session
```

The trick is the **IdP's own session cookie**. App B never sees a password, and the user sees only a quick redirect. Each app still keeps its own session.

Vocabulary: **IdP** (identity provider: Okta, Entra ID, Google Workspace) and **SP** or **RP** (service provider or relying party: your app).

## SAML or OIDC?

| | SAML 2.0 | OIDC |
|---|---|---|
| Format | Signed XML | Signed JSON (JWT) |
| Era | 2005, enterprise | 2014, web and mobile |
| Transport | Browser POST of an assertion | Code flow |
| Mobile and API fit | Poor | Good |
| Risk | XML signature parsing is notoriously easy to get wrong | Simpler |

Choose OIDC for new work. Support SAML because large customers will require it, and use a proven library or a service that handles both.

## Selling to enterprises

A B2B product usually needs:

1. **SSO per tenant**: each customer has its own IdP, chosen from the email domain. Verify domain ownership with a DNS record first.
2. **SCIM provisioning**: the IdP creates and *deactivates* accounts in your app automatically.
3. **Just-in-time creation**: the account is made at first login.
4. **Group mapping**: IdP groups become roles in your app.
5. **Enforcement**: once enabled, password login for that tenant is blocked, with a break-glass admin.

Without SCIM, a fired employee cannot log in again but their current session and API tokens live on. Deprovisioning must revoke those as well.

## In production

- The IdP is a single point of failure. If it is down, nobody logs in. Existing sessions should keep working.
- It is also a single point of compromise, so it deserves phishing-resistant MFA.
- Decide the session length deliberately. Your 30-day session outlives the IdP's policy.

## Common mistakes

- Trusting an assertion without checking audience, expiry and signature. Verify exactly the element you then read; XML signature wrapping exploits the gap.
- Allowing tenant A's IdP to assert users in tenant B's email domain.

## Advantages and disadvantages

**Advantages**

- One strong login, protected by MFA in one place.
- Staff leaving the company lose access everywhere at once.
- Fewer passwords, fewer resets.

**Disadvantages**

- If the identity provider is down, nobody can log in anywhere.
- If it is compromised, everything is.
- Per-customer setup makes support more work.

## When to use it, and when not

**Use it when**

- Several applications share the same users.
- You sell to companies. Many require it before buying.

**Avoid it when**

- One consumer app with its own users: "Sign in with …" or passkeys are enough.

## Interview questions

**How does single logout work?** The IdP notifies every app, by redirect or back-channel call. It is unreliable in practice, so short sessions matter more.

**SP-initiated or IdP-initiated login?** SP-initiated starts in your app and carries a request ID to check. IdP-initiated arrives unannounced and is more exposed to login CSRF. Prefer the first.

## Exercises

1. Draw the redirects for a user opening a second app when already signed in.
2. Customer Acme enables SSO. Their employee also belongs to another tenant of yours. What breaks if you key users by email?

<details><summary>Answers</summary>

1. App → IdP (cookie present, no prompt) → App callback → local session.
2. One global account is now controlled by Acme's IdP. Scope identities by `(tenant, issuer, subject)` and memberships separately.
</details>

## Summary

With SSO, applications send users to one identity provider and trust its signed answer. The provider's own session cookie means the second app needs no login. Use OIDC for new work and support SAML for enterprises. Pair it with SCIM so that leavers lose accounts, sessions and tokens.

## Quiz

1. What makes the second application's login silent?
2. What does SP mean?
3. SAML uses which data format?
4. What does SCIM do?
5. Does ending the IdP session end app sessions?

<details><summary>Quiz answers</summary>

1. The session cookie at the identity provider.
2. Service provider: the application.
3. XML.
4. Creates, updates and deactivates accounts automatically.
5. Not by itself.

</details>

## Runnable code

- [code/sso.ts](code/sso.ts): One identity provider and two applications: silent second login, audience checks, tenant isolation, and what logout does not do

---

← [MFA and Passkeys](../08-mfa-and-passkeys/) · [API Keys and Service Authentication](../10-service-authentication/) →

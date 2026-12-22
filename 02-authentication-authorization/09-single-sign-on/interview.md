# Single Sign-On — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is SSO?
2. What are the IdP and the SP?
3. Name two SSO protocols.

## Intermediate

4. How does the second app know I am logged in?
5. SAML or OIDC?
6. What is SCIM for?

## Advanced

7. Why is single logout unreliable?
8. How do you isolate tenants in a multi-tenant SSO design?
9. What is XML signature wrapping?

---

## Answer sketches

<details><summary>Show</summary>

**1.** One login at an identity provider that gives access to several applications.

**2.** The IdP authenticates users. The SP is the application that relies on it.

**3.** SAML 2.0 and OpenID Connect.

**4.** It redirects to the IdP, which recognises its own cookie and returns a signed answer immediately.

**5.** OIDC for new applications. SAML where existing enterprise systems need it.

**6.** Provisioning: keeping accounts in apps in step with the company directory, above all for removals.

**7.** It needs every application to respond. Networks fail, tabs are closed, and some apps do not support it. Short sessions are the safety net.

**8.** Each connection belongs to one tenant, may only assert its verified domains, and identities are keyed by connection and subject.

**9.** The attacker moves the signed element and adds a forged one. The library verifies one and the application reads the other.

</details>

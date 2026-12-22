# OpenID Connect — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Sign in with Google
Build it for real with `openid-client`: PKCE, `state`, `nonce`, your own session, and logout.

## 2. Two providers, one user
Add GitHub as well. GitHub's user login is OAuth 2 without an ID token. What must you do differently, and which guarantees do you lose?

## 3. Account takeover lab
Build a careless provider that does not verify emails, and an app that links by email. Take over an account. Then fix it.

## 4. Your own issuer
Publish discovery and JWKS documents, issue ID tokens, and have a standard OIDC library log in against your server.

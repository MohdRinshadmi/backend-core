# Single Sign-On — Cheat Sheet

| Term | Meaning |
|---|---|
| IdP | Identity provider (Okta, Entra ID, Google Workspace, Keycloak) |
| SP / RP | Your application (SAML / OIDC word) |
| Assertion | SAML's signed statement about the user |
| ACS URL | Where the IdP posts the assertion |
| Entity ID | The name of an IdP or SP |
| SCIM | API for creating and removing accounts |
| JIT | Account created at first login |

**Checks for each assertion or ID token:** signature from *this tenant's* IdP · audience is me · not expired · answers a request I sent · not used before · email domain belongs to this tenant.

```
GET  /scim/v2/Users?filter=userName eq "ada@acme.com"
POST /scim/v2/Users
PATCH /scim/v2/Users/42   { "Operations": [{ "op": "replace", "path": "active", "value": false }] }
```

# Single Sign-On — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. SSO with Keycloak
Run Keycloak locally and connect two small apps by OIDC. Log in once, observe the second login, and test logout.

## 2. Multi-tenant connections
Model tenants, verified domains, connections and group mappings. Prove with tests that no tenant can create a login for another.

## 3. SCIM endpoint
Implement create, get, filter by `userName`, and deactivate. Deactivation ends sessions and tokens in the same transaction.

## 4. Read a SAML response
Use a SAML tracer browser extension on a test IdP. Mark the issuer, audience, conditions, subject and signature. Explain the XML wrapping attack on that example.

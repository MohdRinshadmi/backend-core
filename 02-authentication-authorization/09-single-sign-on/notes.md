# Single Sign-On — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Apps stop checking passwords and trust signed statements from one place.

## Flow
```
App B → redirect to IdP → IdP cookie present → redirect back with proof → App B creates its own session
```

## Three layers of sessions
1. The IdP session.
2. Each application's session.
3. Long-lived API tokens, which people forget.

Offboarding must end all three.

## SAML or OIDC
| | SAML | OIDC |
|---|---|---|
| Format | XML | JSON |
| Proof | Assertion | ID token |
| Good for | Existing enterprise systems | Everything new |

## What a B2B product needs
connection per tenant · verified domain · just-in-time creation · group → role mapping · SCIM · enforced SSO · break-glass admin

## What trips people up
- Any tenant's IdP can claim any email. Accept only that tenant's domains.
- XML signature wrapping: read exactly the element whose signature you checked.
- Clock differences between systems cause "assertion not yet valid".

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)

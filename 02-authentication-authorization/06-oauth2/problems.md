# OAuth 2 — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Real servers
Turn the simulation into two HTTP servers, with a login page, a consent page, cookies and form posts. Then run the attacks against them.

## 2. Device flow
Implement RFC 8628: device code, short user code, polling with `authorization_pending` and `slow_down`.

## 3. Connect a provider
Build "connect your GitHub" in an app: store tokens encrypted, refresh where needed, and handle the user revoking access on GitHub's side.

## 4. Threat model
List every place where a code, token or secret exists or travels. For each, name the attack and the defence. Compare your list with RFC 9700.

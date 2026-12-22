# Refresh Tokens — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A complete token service
Build `/login`, `/token`, `/logout` and `/devices` on SQLite with atomic rotation. Test it with 50 parallel refreshes of one token: exactly one may win.

## 2. Client in two tabs
Coordinate refreshes between browser tabs.

**Hint:** the Web Locks API (`navigator.locks.request`) or `BroadcastChannel`.

## 3. Alarm handling
Decide what the user sees after a detected reuse. Write the email. How do you avoid frightening people because of a poor network?

## 4. Sender-constrained tokens
Implement the idea of DPoP: the client holds a key pair and signs each request. Show that a copied token is useless elsewhere.

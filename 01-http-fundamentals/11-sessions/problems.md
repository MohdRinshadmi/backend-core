# Sessions — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Redis store
Replace the `Map` with Redis behind an interface `{ get, set, touch, destroy }`. Keep the same checks passing against both stores.

## 2. Sudo mode
Require the password again for sensitive actions if it was last entered more than ten minutes ago.

**Hint:** store `lastAuthAt` in the session.

## 3. Concurrent session limit
Allow three devices per user. Logging in on a fourth ends the oldest. Handle two logins at the same moment correctly.

## 4. Suspicious session detection
Decide what to do when a session suddenly appears from another country. Think about VPNs and mobile networks before choosing to block.

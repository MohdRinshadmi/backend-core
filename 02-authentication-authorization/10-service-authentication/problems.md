# API Keys and Service Authentication — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Developer key management
Build a page to create, name, scope, rotate and revoke keys. Show the prefix and last use. Warn about keys unused for 90 days.

## 2. Signed requests library
Write both sides in two languages. Agree on rules for query order, empty bodies, repeated headers and Unicode. Publish test vectors.

**Hint:** compare with RFC 9421 (HTTP Message Signatures).

## 3. Cloud without keys
Set up GitHub Actions with OIDC federation to a cloud account. Limit the role to one repository and one branch. Delete the old keys.

## 4. Leak drill
Commit a fake key in a private test repository. Measure the time until you detect it, revoke it, and know what it was used for.

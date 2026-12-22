# Sessions vs Tokens — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Backend for frontend
Build a BFF: the browser has only a session cookie; the BFF stores access and refresh tokens and calls the API. The browser must never see a token.

## 2. Compare under load
Measure requests per second for an in-memory session, Redis session, HS256 and ES256. Where does verifying a signature cost more than a Redis lookup?

## 3. Revocation drill
Write the runbook for "our signing key leaked". Include overlap, caches, the order of steps and how to inform users. Practise it on your code.

## 4. Migration
Move an application from week-long JWTs to sessions without logging anybody out.

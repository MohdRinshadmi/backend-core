# Cookies — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A cookie jar
Write a client-side jar that stores cookies from responses and picks the right ones for each URL, following `Domain`, `Path`, `Secure`, `Max-Age` and host-only rules.

**Hint:** RFC 6265 section 5 gives the algorithm. Longest path first.

## 2. Encrypted cookie
Store a small JSON object encrypted and authenticated with AES-256-GCM, with expiry inside and support for rotating keys.

**Hint:** a new random 12-byte IV each time; put a key ID in front.

## 3. Show CSRF, then stop it
Run two local servers on different ports with different hostnames (`127.0.0.1` and `localhost` count as different sites). Make one submit a form to the other. Test `None`, `Lax` and `Strict`.

## 4. Consent-aware cookies
Design middleware that holds back non-essential cookies until the user agrees, and deletes them when consent is withdrawn.

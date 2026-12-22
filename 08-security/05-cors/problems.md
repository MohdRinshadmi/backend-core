# Same-Origin Policy and CORS — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A test for configuration
Write a program that checks an API with twenty origins (foreign, `null`, similar, `http`, with a port) and reports every unjustified permission.

## 2. Customers with their own domains
Each customer of your platform enters the domains that may call the API. Where do you store the list, how do you cache it, and what happens in the preflight, which does not say which customer it concerns?

**Hint:** the preflight contains no token. Perhaps the customer is in the path or in the host name.

## 3. Cache and CORS
Build a case where a cache without `Vary: Origin` breaks a page. Then show the opposite: what does `Vary: Origin` cost in hit ratio with 500 origins?

## 4. Without reading
Find out something about a logged-in user from a foreign page, without being able to read an answer.

**Hint:** size, duration, number of frames, loading or error of a picture. Look up "XS-Leaks", and which headers from Topic 04 help.

# Broken Access Control — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Find the holes by yourself
Write a program that records all requests of user A, and repeats them with the session of user B. Report every answer that contains A's data.

**Hint:** the Burp extension *Autorize* works this way. Compare content, not only the status.

## 2. Rules in one place
Move all rules of an application into a policy engine (OpenFGA, Cedar, OPA). How do you handle lists, where you cannot ask for each row?

## 3. Row-level security under load
Measure a query on a million rows with and without a policy. Which index is missing? And how do you prevent the tenant from leaking to the next request in the pool?

## 4. Rights over time
An employee changes department. Which tokens, shared links, jobs, API keys and caches still contain the old rights? Design how they all become invalid within five minutes.

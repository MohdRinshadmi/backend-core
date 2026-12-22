# Encryption and TLS in Practice — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Tokens of other services
Your application stores OAuth tokens of customers. Design the encryption with envelope, versions, context and rotation. Then assume that somebody has a dump of the database, and describe what they can do.

## 2. Deletion by key
One key per customer. When the contract ends, it is destroyed. Which copies of the data are still readable nevertheless?

**Hint:** search index, cache, logs, data warehouse, the key itself in a backup.

## 3. Your own small CA
Build a CA for services, with certificates that are valid for 24 hours and renewed automatically. What happens if the CA is down for 25 hours?

## 4. Attack a tag comparison
Compare a MAC with `===` and with `timingSafeEqual`. Can you measure the difference locally? What about over a network?

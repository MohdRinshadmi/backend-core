# Timeouts and Retries — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Storm
Simulate a service with a capacity of 1,000/s and clients with retries. After a peak of 10 seconds it must remain down. Then find out which single change lets it recover: jitter, budget, breaker, or shedding.

## 2. A client to keep
Build a client with deadline, retries, jitter, budget, `Retry-After`, idempotency keys and metrics. Test it against a server that hangs, breaks off, answers slowly byte by byte, and returns 503.

## 3. Deadlines through four services
Pass on the deadline through HTTP, a queue and a database. What does a deadline mean for a message that waits for ten minutes?

## 4. Finding a value
From 10,000 real response times, work out the timeout at which at most 0.1% of the good answers are lost. What does it look like at night and during the day?

**Hint:** timeouts that were fine last year are often too short after growth. Make the check part of monitoring.

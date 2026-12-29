# Test Doubles — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A verified fake
Write a fake for a message queue (publish, consume, ack, redelivery after a timeout) and a shared suite. Run it against the fake and a real queue (Redis streams or the SQLite queue from Module 09).

## 2. Unmock a codebase
Find a test file with heavy module mocking. Rewrite it with dependency injection and fakes. Compare length, readability and what each version catches.

## 3. Record and replay
Write a small HTTP recorder: in record mode it calls the real API and saves responses, in replay mode it serves them. Discuss when recordings go stale.

**Hint:** store the request method, path and body hash as the key.

## 4. Time travel
Test a subscription renewal job (monthly, with retries over three days and a grace period) using only fake timers and an injected clock. Cover month ends and leap years.

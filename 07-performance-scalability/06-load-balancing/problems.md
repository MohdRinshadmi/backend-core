# Load Balancing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Reverse proxy
Write a small L7 balancer with `node:http`: least connections, active and passive checks, limited repeats, `X-Forwarded-For`, streaming without buffering.

## 2. Canary
Send 1% of the users to a new version, always the same users, and return automatically if its error rate is higher.

**Hint:** hash of the user ID modulo 100. How many requests do you need before 1% tells you anything?

## 3. Old numbers
Simulate 10 balancers that see the load of the servers with a delay of 100 ms. Compare "least" with "power of two". What happens with a longer delay?

## 4. Two regions
Users go to the nearest region. If one fails, everyone goes to the other. Will it hold? What has to be prepared?

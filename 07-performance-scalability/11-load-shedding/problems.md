# Load Shedding and Backpressure — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Adaptive limit
Implement AIMD and let it run against a service whose capacity is suddenly halved. How quickly does it find the new value? Does it swing?

## 2. Waiting room
A page that lets 500 people per minute into the shop, shows the position, survives a reload and cannot be bypassed.

**Hint:** signed tokens with number and time (Module 02).

## 3. CoDel
Implement the algorithm: if the *smallest* waiting time of the last 100 ms lies above 5 ms, drop requests. Why the smallest and not the average?

## 4. All together
One service with rate limiting, load shedding, bulkheads, breakers, retries with a budget, and deadlines. Load it to 300%, make a dependency fail in the middle, and describe what the users experience. This is the exam for Module 07.

# Circuit Breakers and Bulkheads — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. The whole chain
Combine timeout, retry, bulkhead, breaker and fallback to one function. Change the order on purpose, and show what goes wrong each time.

## 2. Chaos
Put Toxiproxy (or your own proxy) between a service and its dependency: delay, interruption, 10% errors. Write down what users notice before and after adding protection.

## 3. Adaptive limit
A bulkhead that finds its own size: slowly larger as long as the response time is good, and clearly smaller when it worsens.

**Hint:** TCP does exactly this (AIMD). Netflix published `concurrency-limits`.

## 4. Display
A page with all breakers: state, error rate, calls in the last hour, and a button to open one by hand. Who may press it, and where is it recorded?

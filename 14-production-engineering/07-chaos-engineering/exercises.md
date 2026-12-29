# Chaos Engineering — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/chaos.ts`. Why does the latency fault show 0 errors for the naive checkout, yet fail the hypothesis?
2. Why does the error experiment stop after about 49 requests?
3. Why does the resilient checkout's p99 rise to about 190 ms under the latency fault, and not 800?

## B. Build

4. Add a fault where recommendations return invalid JSON. What happens to each checkout?
5. Add an experiment where 100% of recommendation calls are slow. Does the resilient checkout hold? What would a circuit breaker add?
6. Make the abort condition also trigger on p99 above 1 s over the last 50 requests.
7. Write an experiment plan for "kill one of three API pods during peak".

## C. Reason

8. Your manager says "we cannot break production on purpose". How do you start?
9. An experiment fails. The team says "we know, it is on the backlog". What now?
10. Should chaos experiments run in CI?

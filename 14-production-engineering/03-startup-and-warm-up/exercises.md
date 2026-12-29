# Startup and Warm-up — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/startup.ts`. Why does the gated run send fewer requests in total?
2. In part 3, why are there still 25 misses after preloading 100 products?
3. In part 4, why does fixed 1 s retry never recover, even after two minutes?

## B. Build

4. Add a fifth row to part 1: 40 pods behind PgBouncer with 200 server connections and 2,000 client connections allowed.
5. Make part 2's instance report not ready if the database connection drops later, and ready again after reconnecting.
6. Change part 4 to "equal jitter" (half fixed, half random). How long does recovery take?
7. Add a slow start to part 3: new instance gets 10% of traffic, then 50%, then 100%. How does that change the database load?

## C. Reason

8. Should the readiness probe check the database?
9. Your service takes 90 s to start. What problems does that cause, and what do you do?
10. A cache warm-up queries the database for 30 s on every pod during a deploy of 40 pods. What could go wrong?

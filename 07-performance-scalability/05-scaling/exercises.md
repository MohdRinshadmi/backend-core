# Scaling Up and Out — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. One instance manages 250 requests/s at 100% CPU. The peak is 2,000/s. How many, at a target of 60% and N+1?
2. Run `code/scaling.ts`. From how many servers does the system with coordination become slower?
3. Which of these prevent a second instance: a `Map` with sessions; an LRU cache for countries; uploads in `./uploads`; `setInterval` for nightly invoices?

## B. Build

4. Move the sessions of a server from memory to a shared store, without changing the routes.
5. Write the formula of the autoscaler with minimum, maximum and slow scaling down.
6. Make sure a nightly task runs only once with five instances.
7. Find the limit of your own API by load test. Which resource is full first?

## C. Reason

8. After doubling the application servers, everything is slower. Explain.
9. A service for sending emails has CPU at 5%, but 400,000 waiting messages. How do you scale?
10. The boss wants to save money and run one instance at night. What do you say?

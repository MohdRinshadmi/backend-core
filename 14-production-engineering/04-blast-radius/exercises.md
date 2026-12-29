# Blast Radius — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/blast-radius.ts`. In the 15-minute plan, which waves cause damage, and which never ship?
2. Why do retries make the shared fleet worse?
3. Why are about 56 tenants still affected with shuffle sharding?

## B. Build

4. Change part 1's leak to appear after 2 hours. Which plan is best now? What bake time would you choose?
5. Make the poison tenant's client stop after one failed attempt. What changes for the shared fleet?
6. Add a layout to part 2: 10 cells of 2 hosts. Compare with shuffle sharding.
7. Implement a router that moves a tenant to a new cell, and list what must move with it.

## C. Reason

8. A global configuration service is used by every region at startup. What is the blast radius, and how do you reduce it?
9. Should every service be split into cells?
10. How do you keep a cell router from being a single point of failure?

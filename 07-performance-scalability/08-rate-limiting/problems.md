# Rate Limiting — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Distributed limiter
Three processes, one shared store, 10,000 parallel requests. Prove that never more than the limit are allowed, and measure what the access to the store costs.

## 2. Fewer trips
Each server fetches portions of 20 tokens and uses them locally. How inexact does this become, and how do you return unused ones?

## 3. Plans
Free, Pro and Enterprise, with limits per second and per month, usage display for customers, warning at 80%, and change of plan in the middle of the month.

## 4. A clever attacker
Attack your own login: many IPs, one password for many accounts, slow guessing. Which limit helps against which?

**Hint:** also count failures over *all* accounts together, and by password hash prefix if the same one keeps coming.

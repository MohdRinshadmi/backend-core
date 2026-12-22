# Circuit Breakers and Bulkheads — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Do not ask again and again a question whose answer is known.

## Settings to begin with
Window 10 s · at least 20 requests · 50% errors · open for 30 s, doubling up to 5 min · 3 tests

## Protection, complete
| Tool | Protects against |
|---|---|
| Timeout | Waiting for ever |
| Retry | Brief faults |
| Bulkhead | One dependency using up everything |
| Breaker | Pointless calls during a long failure |
| Fallback | An error for the user |
| Load shedding | Too many requests to ourselves |

## Size of a bulkhead
Little's Law: requests/s × normal duration × 2 to 3.

## What trips people up
- In half-open, several requests arrive at once. Only let the set number through.
- A late success from before opening must not close the breaker.
- A library with one breaker *per request object* never opens.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)

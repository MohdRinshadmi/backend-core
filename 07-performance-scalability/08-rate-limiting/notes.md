# Rate Limiting — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Who? How much? In what time? And what happens afterwards?

## Choosing
| Wish | Algorithm |
|---|---|
| Rough and simple | Fixed window |
| "100 per minute", fairly exact, little memory | Sliding counter |
| Bursts allowed | Token bucket |
| Exact, few requests (login: 5 per 15 minutes) | Sliding log |
| Constant outflow to a weak system | Leaky bucket |

## Layers
CDN (per IP, coarse) → gateway (per key) → application (per user and action) → concurrency limit

## Login
By account: 5 failures, then growing waiting times. By IP: 50 per hour. Same answer whether or not the account exists (Module 02).

## What trips people up
- Clocks of several servers differ. Take the time from the store.
- IPv6: limit by /64, not by a single address. A customer has billions of them.
- Whether refused requests count too is a decision. If so, an impatient client never gets out.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)

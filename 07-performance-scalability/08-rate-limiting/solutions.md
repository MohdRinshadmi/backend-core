# Rate Limiting — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The fixed window lets twice the limit through. The sliding log stays exactly at the limit, and the sliding counter lets through 101, because it only estimates. The bucket allows its capacity plus what has flowed in.

**2.** Sliding log. Five time stamps per user are no problem.

**3.** The state can be calculated from the time that has passed since the last request.

## B. Build

**4.** Key from user or IP. `Retry-After = ceil((1 − tokens) / rate)`. Set the headers for successful answers too.

**5.** `take(key, cost)`: a search 1, an export 20. The capacity must be at least as large as the highest cost.

**6.** Check both, and only deduct if both allow it. Otherwise a refused request uses up the daily quota.

**7.** A full bucket is the same as none. Delete regularly all that would be full again by now, or use an LRU with a limit.

## C. Reason

**8.** Limit by account after login, and set the IP limit much higher or only for anonymous and failed requests.

**9.** Clients repeat immediately after 429. Send `Retry-After`, correct your own clients, and count refused ones as well if need be.

**10.** For normal reading open, with a local limit. For login and paid SMS closed, or with a strict local limit.

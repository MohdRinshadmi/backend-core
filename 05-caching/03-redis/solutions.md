# Redis — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose the structure

**1.** A set with `SADD` and `SCARD`. Then HyperLogLog, with an error of about 0.8% in 12 KB.

**2.** A sorted set with the time as score: `ZADD recent:42 <now> <product>`, then `ZREMRANGEBYRANK recent:42 0 -11`.

**3.** A sorted set with the due time as score. Fetch with `ZRANGE jobs 0 <now> BYSCORE LIMIT 0 10`, and remove in the same Lua script, so that no two workers get the same one.

## B. Build

**4.** All GETs arrive before the first SET, so everyone writes 1. INCR reads and writes in one step.

**5.** Store a `Map<string, string>` as the value, and return `WRONGTYPE` if the key holds another kind of value.

**6.** `INCR` on a key with the user and the minute, and set its expiry on the first hit, in one Lua script. Refuse above 100.

**7.** Loop with `SCAN … MATCH tmp:* COUNT 500` and `UNLINK` each batch. Never `KEYS`.

## C. Reason

**8.** `SLOWLOG`: perhaps `KEYS`, `SMEMBERS` on a huge set, or a long Lua script. Also forks for snapshots and swapping.

**9.** Under memory pressure Redis deletes the queue, with the jobs in it. Use separate instances.

**10.** A second worker enters, and both are active. Extend the lock regularly, and protect the data itself with a constraint, version or fencing token.

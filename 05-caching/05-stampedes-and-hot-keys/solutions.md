# Stampedes, Hot Keys and Other Failures — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** 100, then 1, then 1 in the background without anyone waiting.

**2.** 20, one for each instance.

**3.** 1,000. Without protection, each starts its own rebuild.

## B. Build

**4.** `Promise.race([load(), sleep(2000).then(() => { throw new Error("timeout"); })])` inside the flight. Cancel the query as well if the driver supports it.

**5.** `SET lock:key <token> NX PX 5000`. The winner loads and stores. The others serve the stale value, or wait briefly and read the cache again.

**6.** Check the format, cache "not found" for 30 seconds, limit requests per client, and use a Bloom filter if it is still too much. Random IDs never repeat, so cached "not found" answers alone do not help.

**7.** Use the formula from the cheat sheet. Most runs show one or a few early loads and no miss at the expiry itself.

## C. Reason

**8.** The others must do something in the meantime. Waiting requests hold connections and memory, so an old value is better.

**9.** Limit concurrent database queries, reject or simplify part of the traffic, warm the most popular keys, then let traffic back in.

**10.** A key lives on one node. Keep it in process for a second, or store copies under several names, on different slots.

# PantryPal — Interview Guide

> Everybody has built a recipe app. Your job is to show in two minutes why yours is different.

## The project in two minutes

Say it in your own words, with your own numbers:

> "PantryPal is a recipe backend with FastAPI and PostgreSQL. The recipes are the easy part. I built it to learn how to handle data I cannot trust, and caches that must not lie.
>
> Uploads are streamed and counted, and the type and the pixel size come from the first bytes. So a tiny file with 100 megapixels is refused without decoding. A separate worker with a memory limit turns, shrinks and re-encodes the photos, which also removes the GPS position.
>
> Search runs in PostgreSQL with weights, accents and trigram correction. On 100,000 recipes it has a p95 of … ms without a cache. In front of it is Redis. The difficult part was a race: a slow reader could put an old version back after an update. I reproduced it in a test and closed it.
>
> Users can import recipes from a URL. The server resolves the name, checks the address, and connects to exactly that address, also after redirects."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Upload through the API | Directly to the storage | The API carries the bytes. It wins: checks before anything is stored. For videos I would choose the other way |
| Variants in advance | On the first request | Storage for variants that nobody opens |
| Full-text search in PostgreSQL | Elasticsearch | Fewer options for ranking and facets. It wins: always current, one system |
| Queue in PostgreSQL | Redis | Polling. It wins: image row and job in one transaction, no eviction |
| One version number for all search pages | Finding the affected pages | One change makes all pages cold, so the hit ratio depends on the write rate |
| `public, no-cache` for recipes | `max-age=60` | One request each time, though usually a `304`. It wins: corrections are visible at once |
| ETag covers the pictures | A separate version | An editor can get `412` because a picture became ready |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. How do you check that an uploaded file is really a picture?
2. What does `If-Match` protect against?
3. What is the difference between `no-cache` and `no-store`?

**Intermediate**

4. Why does the upload answer `202` and not `201` with the finished picture?
5. How does "cafe" find "Café", and "spagetti" find "spaghetti"?
6. You delete the cache key after each update. How can an old version still get into the cache?
7. What happens when Redis fails?

**Advanced**

8. A colleague says: "We block `localhost` and `127.0.0.1`, so the import is safe." What do you answer?
9. Since this morning, all new pictures stay in `processing`. How do you proceed?
10. The app grows to 50 million recipes and 5,000 searches per second. What breaks first, and what do you change?

<details><summary>Show</summary>

**1.** In three steps. The first bytes must match one of three allowed formats. The header must announce at most 40 megapixels. Then the worker decodes it and writes a new file. Only this last step proves it, and it removes everything that was hidden in the file. I ignore the name and the `Content-Type` of the client.

**2.** Against lost updates. Two people read version 7. The first saves version 8. The second still sends `If-Match: "v7"` and gets `412` instead of overwriting silently. The comparison happens in the `UPDATE` itself, because a separate check has a gap.

**3.** `no-cache` allows storing, but the cache must ask before each use, which is cheap with an ETag. `no-store` forbids storing. I use the first for recipes, and the second for tokens and errors.

**4.** Processing takes seconds of CPU time and up to 160 MB of memory. In the API, a few uploads would block everything else. So the request only stores the file and a job in the queue. The client gets a status URL.

**5.** The first is analysis: the text search configuration removes accents before stemming, in the index and in the query. The second is similarity: if nothing was found, I look for the known word that shares the most groups of three letters. The answer says that the query was corrected, because a guess can be wrong.

**6.** A reader misses and loads version 7. Before it stores it, a writer commits version 8 and deletes the key. Then the reader stores version 7, and it stays until the TTL ends. I solved it with a ticket: the reader may only store if its ticket still lies under the key, and the writer's delete removes the ticket.

**7.** Requests get slower, but they work. The calls to Redis have timeouts of 50 ms, and every error counts as a miss. `/readyz` does not check Redis, or a failed cache would take all instances out of service. The risk is the load on the database. So I tested it: without a cache it manages … searches per second. Above that I need a limit for simultaneous queries.

**8.** That stops only the two obvious spellings. `2130706433`, `[::ffff:7f00:1]` and `127.1` are the same address. A domain of the attacker can point to `169.254.169.254`, and a harmless page can redirect there. So I check the resolved address, connect to exactly this address, and repeat it for each redirect. In addition, the network should not let this service reach internal systems.

**9.** First I look at the age of the oldest job and the number of finished ones. If nothing gets finished, I check whether the worker is running and why it stopped. `OOMKilled` would point to one picture that kills it again and again. The number of attempts should end this after three. If it is running, I look at the last error: often it is the storage or its credentials. What changed this morning, a deploy or an expired key? Nothing is lost, because the uploads are still in `incoming/`. But I check the lifecycle rule, since it deletes them after some days. Afterwards I add an alert on the age of the oldest job.

**10.** Search. Ranking a frequent word over millions of hits is expensive, and the single version number for all pages makes the cache useless with constant changes. I would first accept 30 seconds of staleness for search, which brings the hit ratio back. Then read replicas. If that is not enough, a separate search system, fed through an outbox, and I accept that it lags by a second. The pictures are no problem: they are already on the CDN.

</details>

## Be ready to show

- The 77-byte picture that claims to be 50,000 × 50,000, and your answer to it
- The race test failing with a simple cache, and passing with yours
- One `EXPLAIN`, `ILIKE` against full text
- The dashboard while Redis is stopped

---

← [Rubric](rubric.md) · [Project brief](README.md) →

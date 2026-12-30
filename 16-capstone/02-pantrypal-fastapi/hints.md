# PantryPal — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **One image, two commands:** API and worker. The worker is the only process that decodes pictures.
- **Changes come from three sides:** the API, the worker (picture ready) and imports. If each invalidates the cache in its own way, one will be forgotten. Let one function save a recipe, raise the version and invalidate.
- **The storage and the database have no common transaction.** Decide for each order of steps what remains after a crash. An orphaned file is cheap, and a row without a file is a broken page.

## M1: recipes

- An ID in the wrong format is a `404` here, not a `422`. If your path parameter has the type `UUID`, FastAPI answers `422` for you.
- `/recipes/import` and `/recipes/{recipe_id}`: the order of the routes decides which one wins.
- `model_fields_set`, or `model_dump(exclude_unset=True)`, tells "missing" from `null`.
- Pydantic turns a JSON number into a float before you see it, unless the field is a `Decimal`. In the answer, the contract wants a number and not a string. Look at how Pydantic writes a `Decimal` to JSON.
- `If-Match` can hold several ETags or `*`. Parse it properly once, and use the parser for `If-None-Match` as well.

## M2: uploads

- With `UploadFile`, the framework reads the whole body *before* your function and its dependencies run, and Starlette moves large files to the disk. Its `max_part_size` is meant for ordinary form fields, not for files. Check the behaviour of your versions with a large file.
- `Request.stream()` gives you the chunks, and the package `python-multipart` contains a parser that takes chunks and calls you back.
- The signatures: JPEG `FF D8 FF`, PNG 8 fixed bytes, WebP `RIFF`, 4 bytes of length, then `WEBP`.
- `Image.open()` of Pillow reads only the header. The pixels come with `load()`. Give it `formats=[…]`, or it tries every format it knows.
- Pillow has its own protection, `Image.MAX_IMAGE_PIXELS`. By default it only *warns* at first, and its limit is far above 40 megapixels.
- `boto3` is synchronous. Call it in a thread, and limit how many run at once.
- If you answer `413` and close at once, the client may see a broken connection. Reading and throwing away a little more helps.
- Windows clients may send a path with backslashes as the file name.

## M3: pictures

- `ImageOps.exif_transpose()` turns the picture. `thumbnail()` keeps the proportions and never enlarges.
- JPEG has no transparency. A PNG with a transparent background needs a white one first. Some JPEGs use CMYK colours.
- Metadata hides in EXIF, XMP, ICC profiles, comments and PNG text. A clean way: copy only the pixels into a new image.
- 40 megapixels need up to 160 MB decoded, before you even make a copy. That is why the worker does one at a time.
- A Python thread cannot stop a hanging C decoder. A child process can be killed.
- If the lifecycle rule deletes `incoming/` after one day and your worker was down for two, uploads are lost. Choose the number together with your alert.
- Lifecycle rules differ between storage products. Test that yours really deletes, or write a small daily job.
- nginx caches only what `proxy_cache_valid` or the headers allow. `$upstream_cache_status` contains `HIT` or `MISS`. `proxy_cache_lock` prevents a stampede.

## M4: search

- `unaccent()` is not marked as immutable, so a generated column refuses it. A text search configuration that uses `unaccent` as a dictionary, with its name written as a constant, works. The PostgreSQL manual shows it in the chapter about `unaccent`.
- The same configuration must be used in the column and in the query. Otherwise "crème" is stored in one way and searched in another.
- `ts_rank_cd` gives equal numbers to many rows. Without the ID as the second key, pages repeat rows.
- Floats in a cursor: write them so that they come back exactly.
- "tomatoes" is no typing error. The stemmer handles it. Use "spagetti" to test the correction.
- Several transactions that insert the same new words can block each other. Insert the words in sorted order, with `ON CONFLICT DO NOTHING`.
- When a recipe becomes private, its words may still be in `search_words`. Count the uses, or rebuild the table at night. Write down which one you chose and what it reveals.
- Run `ANALYZE` after seeding.

## M5: the cache

- **Closing the race, idea 1:** a reader that misses leaves a random ticket under the key. The writer deletes the key, and with it the ticket. The reader stores its value only if its own ticket is still there. Check and store must be one step, so use a small Lua script.
- **Idea 2:** store the version with the value, and never let a lower version replace a higher one. Then the writer must leave a trace of the new version instead of just deleting. What happens after a deleted recipe?
- The version number for search must be read *before* the database query, not after it.
- A waiting request must not cancel the load for all others when its client goes away. Look at `asyncio.shield`.
- With two API processes you get two loads. That is fine. A distributed lock would be more work and one more thing that can fail.
- If the counter for search versions is evicted, it starts again at a number that was used before. Old pages could come back. A random start value or a timestamp solves it.
- `pickle` in Redis turns a stolen Redis password into code execution. Use JSON.
- Cache "does not exist" for a few seconds at most, and delete it when the recipe is created.

## M6: HTTP

- `no-cache` means "store it, but ask before you use it". `no-store` means "do not store it".
- Starlette has a middleware for gzip. Check three things before you use it: the minimum size, whether `Vary` is also sent without compression, and what happens to your ETag.
- A `304` needs the same `ETag`, `Cache-Control` and `Vary` as the `200`.
- For the grocery list, the versions of all recipes on it plus the chosen servings are enough. One small query.

## M7: foreign addresses

- `ipaddress.ip_address(x).is_global` is a good start, but it is also true for multicast addresses such as `224.0.0.1`. Look at `ipv4_mapped`, too.
- Python's URL functions do not turn `2130706433` into an IP address. The resolver of Linux does, and the one of Windows does not know such a host. So always check what comes *out* of the resolver, and test on the system that you deploy to.
- `httpx` can connect to an IP address while TLS checks the original name: set the `Host` header and the request extension `sni_hostname`.
- `httpx` reads proxy settings from the environment. With a proxy, your address check means nothing. Use `trust_env=False`.
- `asyncio.timeout()` limits the total time.
- A 50 KB page can unpack to 5 GB. Count what comes out, not what comes in.
- A relative `Location` belongs to the URL of the page before.
- Turn exceptions of the import into one of the six codes in the contract. "Connection refused on port 6379" is exactly what an attacker wants to read.

## M8: operations

- Two processes have separate counters. Use the multiprocess mode of the Prometheus client, or one process per container.
- A hit ratio is a rate: hits per second divided by requests per second, over the last minutes. The quotient of the raw counters hides today's problem under last month.

## Finding a bug

| You see | Look at |
|---------|---------|
| Portrait photos lie on their side | Turned after the metadata was removed, or not at all |
| Colours look pale | The ICC profile was dropped without converting to sRGB |
| `processing` for ever | Is a worker running? Oldest job, attempts, last error |
| The worker disappears without a message | Killed for too much memory: `docker inspect` shows `OOMKilled` |
| Old title after a change, sometimes | The race in M5, or a code path that does not invalidate |
| New picture, but clients keep the old recipe | The worker did not raise the version |
| Search ignores the index | The configuration in the query differs from the one in the column |
| `412` although nobody else edits | A picture became ready in between. The ETag covers it as well |
| Import works for `http`, fails for `https` | The certificate is checked against the IP address |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →

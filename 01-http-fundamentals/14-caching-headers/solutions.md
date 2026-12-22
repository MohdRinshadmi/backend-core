# Caching Headers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** Hashed scripts come from cache. HTML is often a 304 or a 200, because it is revalidated or never stored.

**2.** It increases between the calls, if both reached the same cache.

**3.** 150 seconds.

## B. Build

**4.** One for each use, since nothing is kept.

**5.**

```ts
const hash = createHash("sha256").update(content).digest("hex").slice(0, 10);
fs.writeFileSync(`dist/app.${hash}.js`, content);
manifest["app.js"] = `app.${hash}.js`;
```
The HTML template reads names from the manifest.

**6.** Wrap the fetch in try/catch. If it fails or returns 5xx and the entry is within its allowance, return the stored copy.

**7.** The hit rate becomes tiny and one mistake leaks data. `private` is simpler and safer.

## C. Reason

**8.** You cannot reach those browsers until they ask again. Purge the CDN, fix the header, and if possible publish at a new URL. Some users will need a hard reload.

**9.** Send `Cache-Control: no-store` on those pages.

**10.** The origin sees about one request every two seconds per cache location, rather than 2,000.

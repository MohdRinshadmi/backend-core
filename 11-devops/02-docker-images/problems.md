# Docker Images — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. From 1.4 GB to under 200 MB
Take a real Node service with a single-stage Dockerfile. Bring it below 200 MB without changing the code. Measure build time with a warm and a cold cache.

**Hint:** `dive` shows what each layer adds.

## 2. Reproducible builds
Build the same commit twice on two machines and compare the image digests. Find every source of difference (timestamps, file order, `npm` metadata) and remove it.

**Hint:** `SOURCE_DATE_EPOCH` and BuildKit's `rewrite-timestamp`.

## 3. Signal handling for real
Write a server that takes 5 s per request. Start it in five ways (shell form, npm, start script with and without exec, exec form) and send `docker stop` during a request. Record what happens to the request and how long stopping takes.

## 4. Supply chain
Sign your image (cosign), produce an SBOM (syft), and make the cluster refuse unsigned images. What does each step protect against, and what not?

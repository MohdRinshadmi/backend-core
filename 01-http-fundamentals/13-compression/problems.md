# Compression — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Run-length and LZ77
Write a run-length encoder, then a simple LZ77 (distance, length, next character). Compare your ratio with gzip on English text.

## 2. Precompressed static server
At startup, find `.br` and `.gz` files beside the originals. Serve the best one with the right `Content-Type`, `Content-Encoding`, `Vary` and a separate ETag for each.

## 3. Demonstrate BREACH locally
Build a page that repeats a query parameter and contains a secret token. Recover the first characters of the token by comparing compressed sizes. Only against your own server.

## 4. Shared dictionary
Compress 1,000 small JSON messages one by one with zlib's `dictionary` option. How much does a good dictionary help?

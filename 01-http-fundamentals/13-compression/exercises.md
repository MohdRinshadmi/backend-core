# Compression — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Measure

1. Compare the download size of a JSON API or web page with and without `Accept-Encoding: gzip`.
2. Gzip a JPEG, a CSV and a file of random bytes. Explain the three results.
3. Compress the same JSON at gzip levels 1, 6 and 9. Compare time and size.

## B. Build

4. In the script, skip compression for bodies under 1 KB.
5. Accept gzip request bodies safely.
6. Make a compressed SSE stream deliver messages immediately.
7. Respect `Accept-Encoding: gzip;q=0`.

## C. Reason

8. A CDN sometimes returns unreadable bytes to an old client. What is missing?
9. Two services in one data centre exchange 2 KB messages. Should you compress?
10. Explain BREACH in two sentences.

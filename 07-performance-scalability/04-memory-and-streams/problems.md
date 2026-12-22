# Memory and Streams — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Sort more than fits in memory
Sort a 2 GB file with 100 MB of memory: sort parts, write them away, merge them.

**Hint:** "external merge sort". `node --max-old-space-size=100` keeps you honest.

## 2. Upload straight through
Stream an upload to a storage service without storing it on the way. Meanwhile calculate the SHA-256, limit the size, and delete the remains if the user aborts.

## 3. Progress and resumption
A large import that shows its progress, can be cancelled, and continues after a crash where it stopped.

## 4. Web streams
Write the same chain with Node streams and with web streams (`ReadableStream`, `TransformStream`). Compare speed, code and error handling.

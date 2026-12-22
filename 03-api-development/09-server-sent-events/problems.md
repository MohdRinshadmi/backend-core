# Server-Sent Events — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Live notifications
Store notifications in SQLite, stream them, show an unread count, and test with the network switched off and on.

## 2. Two servers
Publish on server A and receive on server B.

**Hint:** Redis Streams store events and give them ordered IDs, which fit `Last-Event-ID` well.

## 3. Stream with `fetch`
Write a client that reads SSE through `fetch` with an `Authorization` header, with reconnection and resuming. Handle an event split over two chunks.

## 4. Token by token
Simulate an AI answer streamed word by word, with a stop button that really cancels the work on the server.

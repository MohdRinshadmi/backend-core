# WebSockets — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Complete chat
Rooms, history in SQLite, catch-up, typing indicators and presence. Kill the server in the middle of a conversation and show that no stored message is lost.

## 2. Two servers
Run two processes and broadcast between them with Redis Pub/Sub, or a small TCP hub of your own. Test two users on different servers.

## 3. Collaborative counter or text
Several clients edit at once. Start with last-write-wins and show lost edits. Then use a CRDT library such as Yjs.

## 4. Load test
Open 10,000 idle connections. Measure memory per connection. Then broadcast to all and measure the delay of the last one.

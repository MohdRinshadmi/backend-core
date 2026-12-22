# WebSockets — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Observe

**1.** The Messages tab lists frames in both directions. Many sites send small heartbeats every half minute or so.

**2.** SHA-1 of the key plus a fixed GUID. It only proves that the server understands WebSocket.

**3.** TCP delivers bytes, not messages. A chunk may contain part of a frame, or several.

## B. Build

**4.** Send `{ "type": "say", "room": "a", "text": "…" }`. Keep `Map<room, Set<socket>>`, validate every message, and remove sockets on close.

**5.** Mark `alive = false` when sending a ping and `true` on pong. If it is still false at the next interval, destroy the socket. The script's heartbeat only sends pings.

**6.** A token bucket per socket. Close with 1008 after repeated violations.

**7.** Give each stored message an increasing ID per room. On connect with `after=41`, send all newer ones first, then live messages.

## C. Reason

**8.** Drain servers gradually, and have clients wait for a random time before reconnecting.

**9.** They keep receiving messages. Publish a "removed" event that makes servers drop them from the room.

**10.** Its send buffer grows until memory runs out. Check the buffered amount, then drop messages, merge them, or disconnect.

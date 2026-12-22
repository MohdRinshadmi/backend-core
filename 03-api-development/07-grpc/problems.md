# gRPC — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Finish the codec
Add signed integers (zigzag), nested messages, repeated fields and `double`. Compare your bytes with `protoc --encode`.

## 2. REST in front, gRPC behind
Build a gateway that offers JSON to browsers and calls a gRPC service. Translate statuses, deadlines and errors correctly.

## 3. Compatibility tests
Encode messages with version 1 and decode with version 2, and the reverse, for every kind of change. Make a table of which survive.

## 4. Measure it
Compare JSON over HTTP/1.1, JSON over HTTP/2 and gRPC, for small and large messages. Which part gives the gain?

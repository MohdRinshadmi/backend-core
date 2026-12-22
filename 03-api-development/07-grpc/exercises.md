# gRPC — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand the encoding

1. Run `code/protobuf.ts`. Explain the first byte, `0a`.
2. Encode the number 300 as a varint by hand.
3. Why is `0` not sent, and what does the receiver see?

## B. Build

4. Add field 3, a boolean `gift`, to the script.
5. Write a `.proto` for a chat: send a message, and receive a stream for a room.
6. Create a real service with `@grpc/grpc-js` and call it with `grpcurl`.
7. Set a deadline of 200 ms from the client. What does the server see when it takes longer?

## C. Reason

8. A colleague deletes field 4 and later adds a new field 4 of another type. What goes wrong?
9. You have four server pods, and one is at 100% CPU. The client uses gRPC through a layer 4 balancer. Why?
10. Is gRPC always faster than REST?

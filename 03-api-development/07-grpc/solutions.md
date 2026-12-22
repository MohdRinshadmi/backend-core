# gRPC — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand the encoding

**1.** `0a` is binary `00001 010`: field number 1, wire type 2 (length-delimited).

**2.** 300 is `10 0101100`. Low seven bits first, with the continuation bit: `ac 02`.

**3.** Zero is the default, so it is left out to save space. The receiver reads 0, whether it was set or not.

## B. Build

**4.** Booleans are varints: `int(3, gift ? 1 : 0)`. An old reader skips it.

**5.** `rpc Send(Message) returns (SendResult); rpc Join(JoinRequest) returns (stream Message);`

**6.** Load the `.proto` with `@grpc/proto-loader`, implement the handlers, and turn on reflection so `grpcurl` can list the services.

**7.** The client receives `DEADLINE_EXCEEDED`, and the server's call is marked cancelled. The handler should check that and stop.

## C. Reason

**8.** Old clients interpret the new data as the old field. The result is silent corruption. Use `reserved 4`.

**9.** One connection goes to one pod, and every call uses it. Use an L7 proxy or client-side balancing.

**10.** Encoding and connections are more efficient. If the database takes 50 ms, users will not notice the difference.

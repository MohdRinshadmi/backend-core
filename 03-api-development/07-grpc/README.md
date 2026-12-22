# Topic 07 — gRPC

> gRPC lets one service call a function on another through a strict contract, compact binary messages and HTTP/2.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**REST with JSON is sending letters.** Anyone can open and read them, and each repeats its headings: "Name: …, Address: …".

**gRPC is an internal phone line with numbered forms.** Both offices have the same form book (the `.proto` file). One says "field 1: a1, field 2: 4999", and the other knows what those numbers mean. It is quick and compact, and both can talk at the same time.

A stranger listening in, without the form book, hears only numbers.

## How it works

```proto
syntax = "proto3";
package orders.v1;

service Orders {
  rpc GetOrder (GetOrderRequest) returns (Order);
  rpc WatchOrder (GetOrderRequest) returns (stream Order);   // server streaming
}
message GetOrderRequest { string id = 1; }
message Order {
  string id = 1;
  int64 total_minor = 2;
  Status status = 3;
  enum Status { STATUS_UNSPECIFIED = 0; STATUS_OPEN = 1; STATUS_PAID = 2; }
}
```

A code generator turns this into typed clients and server stubs in many languages.

**Why it is small:** Protobuf sends field *numbers*, not names. `{"id":"a1","total":4999}` is 24 bytes of JSON and about 7 bytes of Protobuf. The receiver needs the schema to make sense of it.

Four call types: unary, server streaming, client streaming, bidirectional.

## Evolving a contract

- **Never change or reuse a field number.** Mark removed ones `reserved 4;`.
- Adding fields is safe in both directions: old readers skip unknown numbers.
- Missing scalars read as defaults, so `0` and "not set" look the same unless you use `optional`.
- Start enums with `_UNSPECIFIED = 0`.

`buf breaking` checks these rules in CI.

## Deadlines

The client sets a deadline and it travels with the call. If A gives B 500 ms and B has used 200 ms, then C receives 300 ms. When it passes, everyone stops. This prevents work on answers nobody is waiting for. **Always set one**: the default is to wait for ever.

## Compared with REST

| | gRPC | REST + JSON |
|---|---|---|
| Contract | Required | Optional (OpenAPI) |
| Payload | Binary, small | Text, readable |
| Streaming | Built in, both ways | Limited |
| Browser | Needs gRPC-Web or Connect | Native |
| Debugging | `grpcurl` | `curl` |
| HTTP caching | No | Yes |

**Use it** between internal services, for streaming, and across languages. **Avoid it** for public and browser APIs.

## In production

- **Load balancing trap:** gRPC keeps one HTTP/2 connection open. A connection-level (L4) balancer sends every call to the same backend. Use an L7 proxy such as Envoy, or client-side balancing.
- Status codes are gRPC's own: `NOT_FOUND`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`. They travel in HTTP trailers, so HTTP-level dashboards show 200 for failures.
- Retry only `UNAVAILABLE` by default, and only idempotent methods.
- Default maximum message size is 4 MB. Stream larger data.

## Common mistakes

- No deadline, so one stuck service slowly freezes all its callers.
- Reusing the number of a deleted field.
- Creating a new channel for every call, which throws away the benefit of HTTP/2.
- Sending large files in a single message.
- Reading `0` as "not set".

## Advantages and disadvantages

**Advantages**

- Small messages and fast parsing.
- Typed clients generated for many languages.
- Streaming both ways, and deadlines that pass from service to service.

**Disadvantages**

- Browsers cannot call it directly.
- Messages are not readable without the schema.
- Needs HTTP/2-aware load balancing and code generation in the build.

## When to use it, and when not

**Use it when**

- Internal services calling each other often, in several languages.
- Streams between servers.

**Avoid it when**

- Public APIs for unknown developers, and browser clients without a gateway.
- Small systems where JSON over HTTP is already fast enough.

## Interview questions

**Why is gRPC fast?** Binary encoding, one multiplexed connection, header compression, generated parsers.

**How does Protobuf stay compatible?** Fields are identified by number, and unknown numbers are skipped.

## Exercises

1. Run the encoder and match each byte to the schema.
2. You rename `total_minor` to `amount_minor`, keeping number 2. Breaking?

<details><summary>Answers</summary>

1. Tag byte = `(field number << 3) | wire type`.
2. Not on the wire. It breaks generated source code and the JSON mapping.
</details>

## Summary

gRPC defines services in `.proto` files, generates typed code, and sends compact binary messages over HTTP/2. Fields are identified by number, so never reuse one. Always set a deadline. Balance calls at layer 7, because one connection carries them all. Use it inside, and REST outside.

## Quiz

1. How are fields identified on the wire?
2. What happens if you reuse a field number?
3. What does gRPC use as transport?
4. What should every call have?
5. Why can a layer 4 load balancer cause trouble?

<details><summary>Quiz answers</summary>

1. By number.
2. Old and new code read the data as different things.
3. HTTP/2.
4. A deadline.
5. All calls travel over one long connection to the same server.

</details>

## Runnable code

- [code/protobuf.ts](code/protobuf.ts): Encodes and decodes Protobuf by hand: why it is small, and how unknown fields are skipped

---

← [GraphQL](../06-graphql/) · [WebSockets](../08-websockets/) →

# gRPC — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is gRPC?
2. What is Protocol Buffers?
3. Which streaming types exist?

## Intermediate

4. How does Protobuf remain compatible?
5. What is a deadline?
6. gRPC or REST?

## Advanced

7. How do you balance gRPC traffic?
8. How do browsers use gRPC?
9. How do you retry safely?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A framework for remote calls using Protobuf contracts over HTTP/2.

**2.** A schema language and compact binary format.

**3.** Server, client and bidirectional, besides ordinary unary calls.

**4.** Fields have numbers, and unknown numbers are skipped. Numbers must never be reused.

**5.** A time limit set by the caller and passed along the chain, after which everybody stops working.

**6.** gRPC for internal, frequent and typed calls. REST for public and browser use.

**7.** Per request, at layer 7 or in the client, because connections are long-lived and multiplexed.

**8.** Through gRPC-Web or Connect with a proxy. Browser APIs do not give access to the HTTP/2 features gRPC needs.

**9.** Only `UNAVAILABLE` by default, idempotent methods, with backoff, jitter and a retry budget, within the original deadline.

</details>

# gRPC — Cheat Sheet

```proto
syntax = "proto3";
package shop.v1;
service Orders {
  rpc Get(GetRequest) returns (Order);
  rpc Watch(GetRequest) returns (stream Order);
}
message GetRequest { string id = 1; }
message Order { reserved 3; string id = 1; int64 total_minor = 2; optional string note = 4; }
```

| gRPC status | Similar HTTP | Retry? |
|---|---|---|
| `INVALID_ARGUMENT` | 400 | no |
| `UNAUTHENTICATED` | 401 | no |
| `PERMISSION_DENIED` | 403 | no |
| `NOT_FOUND` | 404 | no |
| `RESOURCE_EXHAUSTED` | 429 | with backoff |
| `UNAVAILABLE` | 503 | yes |
| `DEADLINE_EXCEEDED` | 504 | only if idempotent |

```bash
grpcurl -plaintext localhost:50051 list
grpcurl -plaintext -d '{"id":"a1"}' localhost:50051 shop.v1.Orders/Get
buf lint && buf breaking --against '.git#branch=main'
```

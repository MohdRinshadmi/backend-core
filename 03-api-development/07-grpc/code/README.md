# gRPC — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/07-grpc/code/protobuf.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [protobuf.ts](protobuf.ts) | Encodes and decodes Protobuf by hand: why it is small, and how unknown fields are skipped |

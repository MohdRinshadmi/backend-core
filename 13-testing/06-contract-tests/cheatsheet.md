# Contract Tests — Cheat Sheet

```ts
// consumer (Pact JS v3+)
import { PactV3, MatchersV3 as M } from "@pact-foundation/pact";
const provider = new PactV3({ consumer: "orders", provider: "users" });
provider.given("user 42 exists").uponReceiving("get a customer")
  .withRequest({ method: "GET", path: "/users/42" })
  .willRespondWith({ status: 200, body: { id: M.integer(42), name: M.string("Ann"), email: M.email() } });
await provider.executeTest(async (mock) => {
  assert.equal(await ordersClient(mock.url).customerLabel(42), "Ann <ann@example.com>");
});

// provider
import { Verifier } from "@pact-foundation/pact";
await new Verifier({ providerBaseUrl, pactBrokerUrl, provider: "users", providerVersion: sha,
  stateHandlers: { "user 42 exists": () => seedUser(42) }, publishVerificationResult: true }).verifyProvider();
```

```bash
pact-broker publish ./pacts --consumer-app-version $SHA --branch main
pact-broker can-i-deploy --pacticipant users --version $SHA --to-environment production
pact-broker record-deployment --pacticipant users --version $SHA --environment production
buf breaking --against '.git#branch=main'        # protobuf
oasdiff breaking old.yaml new.yaml               # OpenAPI
```

| Change | Safe |
|---|---|
| Add optional field / endpoint | ✓ (tolerant readers) |
| Remove unused field | ✓ (contracts prove unused) |
| Remove / rename used field | ✗ → expand and contract |
| Change type | ✗ → new field |
| New required request field | ✗ |
| New enum value | only if consumers handle unknowns |

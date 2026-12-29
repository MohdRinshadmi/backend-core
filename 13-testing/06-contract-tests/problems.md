# Contract Tests — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Pact end to end
Set up two small services with Pact JS, a Pact Broker in Docker, consumer publishing, provider verification and a `can-i-deploy` step in CI.

## 2. Event contracts
Write contracts for a Kafka event `OrderPlaced` consumed by two services. Check schema compatibility on every producer change.

**Hint:** Pact supports message pacts; schema registries check compatibility on publish.

## 3. Find unused fields
From all consumer contracts, compute which response fields of a provider are never used. Propose which can be removed.

## 4. Bidirectional contracts
Compare consumer-driven Pact with "bidirectional" contracts (the provider's OpenAPI checked against consumer pacts). When is each better?

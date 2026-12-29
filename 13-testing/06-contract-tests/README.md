# Topic 06 — Contract Tests

> When services talk to each other, each side makes promises. Contract tests write those promises down and check them in each service's own pipeline, so a breaking change is caught before deploy, without running the whole system.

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
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A delivery agreement between a bakery and its cafés.**

Each café writes down what it relies on: "a box of 12 croissants, delivered by 7:00, at the back door". The bakery keeps every café's list. Before changing anything (new box size, new delivery time), it checks the lists. If one café relies on the back door, the bakery knows before changing the route, not when an angry café calls at 7:30.

The bakery does not need every café open to check: the lists are enough.

## The problem

The users service renames a field from `name` to `fullName`. Its own tests pass, since they were updated with the code. The orders service still reads `name`, and its tests pass too, since they use a stub of the users service. Production breaks.

| Way to catch it | Problem |
|---|---|
| End-to-end tests with all services | Slow, flaky, need everything deployed together, found late |
| Shared OpenAPI spec | Says what the provider offers, not what each consumer actually uses |
| **Contract tests** | Each consumer states what it uses. The provider checks it on every build |

## Consumer-driven contracts

**Step 1: the consumer side.** The consumer team tests its real client code against a mock provider, which serves examples from the contract. The run records the interactions the client really used: the **contract** (a "pact").

**Step 2: the provider side.** The provider's CI fetches all consumer contracts, replays each request against the real provider (with test data set up through **provider states**), and checks the responses.

From the script, two consumers record what they need from `GET /users/42`:

| Consumer | Needs |
|---|---|
| orders | `id`, `name`, `email` |
| marketing | `id`, `phone` |

Then five provider versions are verified against both contracts over real HTTP:

| Provider version | orders | marketing | Can deploy |
|---|---|---|---|
| v1 | ok | ok | yes |
| v2 adds `avatarUrl` | ok | ok | **yes** |
| v3 drops `phone` | ok | **FAIL**: `phone` missing | no |
| v4 renames `name` | **FAIL**: `name` missing | ok | no |
| v5 sends `id` as a string | **FAIL** | **FAIL** | no |

Ten verifications took a few hundred milliseconds, in the provider's own pipeline, with no other service running. And the provider learns **who** it would break: dropping `phone` is safe for orders but not marketing. A field nobody uses can be removed safely, and the contracts prove that no one uses it.

## Matchers, not exact values

A contract fixes **types and shapes**, not exact data: "`name` is a string", not "`name` is Ann Lee". In the script, the consumer's example is Ann Lee and the provider's test data is Kim Park, and verification passes. Exact values would make the contract break on every data change.

```ts
// Pact (JavaScript)
provider.addInteraction({
  states: [{ description: "user 42 exists" }],
  uponReceiving: "get a customer",
  withRequest: { method: "GET", path: "/users/42" },
  willRespondWith: { status: 200, body: { id: integer(42), name: string("Ann Lee"), email: email() } },
});
```

## Tolerant readers

Compatibility goes both ways. From the script, provider v2 adds `avatarUrl`:

| Consumer reader | Result |
|---|---|
| Strict: rejects unknown fields | **Breaks** |
| Tolerant: reads only what it needs | ok |

Consumers should ignore fields they do not know (**the tolerant reader**, Postel's law). Then providers can add fields freely, and only removals, renames and type changes need care (Module 03 Topic 04).

| Change | Safe? |
|---|---|
| Add an optional field or endpoint | Yes, with tolerant readers |
| Remove or rename a field | Only if no contract uses it. Otherwise expand and contract |
| Change a type | No: add a new field instead |
| Make an optional request field required | No |
| Add a new enum value | Only if consumers handle unknown values |

## Can I deploy?

Contracts and verification results are stored in a **broker** (Pact Broker, PactFlow). Before deploying, each service asks: is my version compatible with the versions of my consumers and providers **currently in production**?

```bash
pact-broker can-i-deploy --pacticipant users --version $GIT_SHA --to-environment production
```

Consumers publish contracts from their CI. Providers verify from theirs, and a webhook triggers verification when a consumer publishes a new contract.

## Other kinds of contract checks

| Approach | How |
|---|---|
| Consumer-driven (Pact) | Consumers say what they use, providers verify |
| Provider-driven, schema-based | Provider publishes OpenAPI or protobuf. Consumers and providers both test against it (bidirectional contracts) |
| Schema registry for events | Kafka/Avro/protobuf schemas with compatibility rules (backward, forward, full) checked on publish (Module 06 Topic 06) |
| Breaking-change linters | `buf breaking` for protobuf, `oasdiff` for OpenAPI, in CI |

## In production

- Every service-to-service API and event has a contract, owned by the consumer.
- Providers verify all consumer contracts on every build, and `can-i-deploy` gates every deploy.
- Consumers use tolerant readers. Providers expand and contract for removals.
- A few end-to-end tests remain for the critical flows. Contracts replace the rest.

## Common mistakes

- Contracts with exact values, so they break on every data change.
- Consumers putting everything the provider returns into the contract, not only what they use.
- Contracts written by the provider "for" consumers: then they describe what is offered, not what is used.
- Verifying contracts but not gating deploys on the result.
- Strict readers that reject unknown fields.

## Advantages and disadvantages

**Advantages**

- Breaking changes caught in the provider's own CI, in milliseconds, before deploy.
- Providers know exactly which fields are used and by whom.
- Replaces many slow, flaky end-to-end tests.

**Disadvantages**

- Needs discipline from both teams, and a broker to share contracts.
- Only checks what is in the contracts: it does not check business behavior.
- Extra tooling for teams with only a couple of services.

## When to use it, and when not

**Use it when**

- Several services or teams depend on each other's APIs or events and deploy independently.

**Avoid it when**

- One team owns both sides and deploys them together, or the API is public with unknown consumers: then use versioning, schema checks and breaking-change linters.

## Interview questions

**What is a consumer-driven contract test?** The consumer tests its client against a mock provider and records what it really requests and reads. The provider replays those interactions against its real implementation in CI. A provider change that breaks a consumer fails the provider's build, before deploy.

**How is it different from end-to-end testing?** It checks each pair of services separately, with no shared environment. It is fast and deterministic, and says exactly which field broke for which consumer. End-to-end tests need everything deployed, are slow and flaky, and find the problem late.

## Exercises

1. Why could v3 drop `phone` without breaking orders?
2. Why does the contract say "name is a string" instead of "name is Ann Lee"?

<details><summary>Answers</summary>

1. The orders contract does not include `phone`: orders never reads it.
2. So the contract survives different test data on each side and only checks what matters for compatibility: presence and type.
</details>

## Summary

Contract tests check the promises between services in each service's own pipeline. Consumers test their client against a mock that serves the contract and record what they use. Providers replay every consumer contract against their real code. In the script, adding a field was safe, while dropping `phone`, renaming `name` and changing `id` to a string each broke a named consumer. Ten verifications took a few hundred milliseconds. Use type matchers, tolerant readers and `can-i-deploy` gates, and keep a few end-to-end tests for critical flows.

## Quiz

1. Who writes a consumer-driven contract?
2. What are provider states?
3. Which changes are safe for a provider with tolerant consumers?
4. What does `can-i-deploy` check?
5. How are event schemas checked for compatibility?

<details><summary>Quiz answers</summary>

1. The consumer, from its own tests of its client code.
2. Named setups ("user 42 exists") that the provider runs before replaying an interaction, so the right test data exists.
3. Adding optional fields and new endpoints.
4. That this version is compatible with the versions of its consumers and providers in the target environment, according to verified contracts.
5. A schema registry with compatibility rules (backward, forward, full), checked when producers publish a new schema.

</details>

## Runnable code

- [code/contracts.ts](code/contracts.ts): Two consumers record contracts against a mock provider, five provider versions verified against both contracts over real HTTP with a can-deploy result, and a strict reader against a tolerant reader

---

← [API Tests](../05-api-tests/) · [End-to-End Tests](../07-end-to-end-tests/) →

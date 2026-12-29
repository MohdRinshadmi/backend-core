# Contract Tests — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The matchers check presence and type, not values. Both names are strings.

**2.** The mock has no interaction for that path and returns 500, so the consumer test fails. The consumer must add the interaction, which puts it in the contract.

**3.** Both contracts include `id` as a number. A string is a type change.

## B. Build

**4.** Interaction: state "user 99 does not exist", `GET /users/99`, status 404. Provider state handler: delete user 99 if present.

**5.** `eachLike(matcher)`: the actual value must be an array, non-empty (or of a minimum length), and every element must match the matcher.

**6.** Version A returns both `name` and `fullName`. Consumers move to `fullName` and publish new contracts. When no contract in production uses `name` any more, `can-i-deploy` lets version B remove it.

**7.** Maps from (consumer, version) to contract, and from (provider version, consumer version) to a result. Track which versions are deployed per environment. "Can X deploy?" means every pair between X and the deployed versions of its counterparts has a passing result.

## C. Reason

**8.** The knowledge of what consumers actually use. Provider-written contracts describe the offer, so they cannot tell which fields are safe to remove, and they can drift from real client code.

**9.** No. Contracts check shapes for known consumers. API tests check behavior: auth, validation, access control, errors.

**10.** Not directly: the consumers are unknown. Use explicit versioning, a published schema, breaking-change linters, and long deprecation periods. Consumer-driven contracts fit internal service-to-service APIs.

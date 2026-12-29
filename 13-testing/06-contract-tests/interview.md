# Contract Tests — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a contract test?
2. What problem do contract tests solve?
3. What is a tolerant reader?

## Intermediate

4. Explain the consumer and provider sides of Pact.
5. What are matchers and provider states?
6. Which API changes are safe?

## Advanced

7. How does `can-i-deploy` work?
8. How do you check compatibility of event schemas?
9. When are contract tests not worth it?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A test that checks one service against the documented expectations of another, separately on each side.

**2.** Breaking changes between independently deployed services, found without slow end-to-end tests.

**3.** A client that reads only the fields it needs and ignores unknown ones.

**4.** The consumer tests its client against a mock and records a contract. The provider replays the contract against the real service, with provider states, and publishes results.

**5.** Matchers check types and shapes rather than exact values. Provider states set up the test data each interaction assumes.

**6.** Adding optional fields and endpoints, and removing fields no consumer uses. Not renames, type changes or new required inputs.

**7.** A broker stores contracts, verification results and which versions run in each environment. It checks that the version to deploy is verified against the deployed versions of its counterparts.

**8.** A schema registry with compatibility modes, checked on publish, plus consumer tests that read the schemas.

**9.** One team owns both sides and deploys them together, or the consumers are unknown (public APIs).

</details>

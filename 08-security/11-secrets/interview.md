# Secrets Management — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Where do secrets not belong?
2. What is a `.env` file for?
3. What does a secrets manager do?

## Intermediate

4. How do you change a signing key without logging out users?
5. How do you prevent secrets from getting into logs?
6. What do you do after a leak?

## Advanced

7. How does a service prove itself to the secrets manager, without needing a secret for it?
8. Why are short-lived secrets better than regular rotation?
9. How do you bring secrets safely into a CI pipeline?

---

## Answer sketches

<details><summary>Show</summary>

**1.** In code, git history, images, frontend bundles, logs, command lines and chat.

**2.** For local settings on your own computer. It is not committed, and an example without values is in the repository.

**3.** It stores encrypted, gives out by role, logs, keeps versions, and supports rotation.

**4.** Make the new one known everywhere, then sign with it, continue to accept the old one until its last token has expired, and remove it.

**5.** A type that hides its value, redaction by field, no bodies in the log, and a test that looks for a known value in the output.

**6.** Replace, invalidate, check its use, clean up, deal with the cause.

**7.** Through the identity of the platform: IAM role, Kubernetes service account or OIDC. The platform vouches for the service, and the token is valid for a short time.

**8.** Rotation happens rarely and is forgotten. Short-lived ones change constantly, so it works demonstrably, and a theft has an end by itself.

**9.** OIDC to the cloud in place of stored keys. Otherwise environment-specific secrets with approval, not available to builds from forks, and third-party actions pinned to a commit.

</details>

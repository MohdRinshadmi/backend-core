# Configuration — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is configuration, according to the Twelve-Factor App?
2. Why read `process.env` in only one place?
3. Why should a service refuse to start on invalid configuration?

## Intermediate

4. How do you handle a boolean environment variable correctly?
5. What is the difference between static and dynamic configuration?
6. How do you find out which source a configuration value came from?

## Advanced

7. Design a safe dynamic configuration system.
8. How do configuration changes cause outages, and how do you prevent it?
9. Should configuration be in the repository?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Everything that varies between deploys of the same build (URLs, credentials, sizes, switches), stored in the environment, separate from code.

**2.** One schema with types, ranges and defaults; one place to document; no conflicting defaults; easy to test.

**3.** The rollout stops at the first instance, the old version keeps serving, and the message names the problem. Otherwise it fails later, in production, far from the cause.

**4.** Accept only explicit values (`true`/`false`, maybe `1`/`0`), reject anything else. Never `Boolean(value)`.

**5.** Static is read once at startup and changed by a deploy. Dynamic is reloaded while running, which skips deploy safety nets unless you rebuild them.

**6.** Layer the sources in a fixed order, record the source for each key while merging, and log it at startup with secrets masked.

**7.** A versioned store, reviewed changes, schema validation on write and on every reload, last known good on failure, gradual rollout with health checks, one-click rollback, an audit log.

**8.** A bad value pushed everywhere at once (a zero timeout, an empty allow list). Validate, canary, limit the size of change, and keep last known good.

**9.** Non-secret configuration, yes: per-environment files reviewed like code. Secrets, no: a secret manager, referenced by name.

</details>

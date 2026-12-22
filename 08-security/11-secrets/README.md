# Topic 11 — Secrets Management

> A secret must not be in the code, must not appear in the log, and must be replaceable at any time.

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
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

The **keys of a company**.

Bad: the key lies under the doormat (**in the code**). Everyone who has ever been there knows about it. And there is one key for all doors, cut 12 years ago. Nobody knows how many copies exist.

Good: a key cabinet with a list. Who took which one, and when (**vault with a log**)? Each person gets only what they need. Visitors get a card that stops working in the evening (**short-lived**).

And if a key is lost, changing the lock is **routine** and not a disaster, because it has been practised. While it is changed, both keys work for a day (**overlap**).

## What is a secret?

Database passwords, API keys, signing keys, certificates' private keys, webhook secrets, tokens for the CI server.

The test: *would I have to act if it were published?*

## Where to?

| Place | Assessment |
|---|---|
| In the code | Never. Git forgets nothing |
| `.env` file | Only locally, and in `.gitignore`. A `.env.example` without values in the repository |
| Environment variables | Usual and acceptable. But they are inherited by child processes and appear in crash reports |
| Mounted file | Somewhat better. Can be updated while running |
| Secrets manager | Best: access by role, log, versions, rotation |
| None at all | Best of all: **identity instead of a secret** |

The last line is the real goal. A server in the cloud has an identity (IAM role, workload identity) and gets temporary access with it. The CI server logs in through OIDC. What does not exist cannot be lost.

Careful: in Kubernetes, `Secret` is only base64. Without encryption at rest and narrow access rights, it is a label and not a protection.

## Check at the start

```ts
const config = loadConfig(process.env);     // everything at once, with clear messages
```

If `SIGNING_KEY` is missing, the process should stop **immediately** with a clear message, and not at 3 a.m. at the first login. Name the variable in the message, never its value.

Also refuse placeholders such as `changeme`. They reach production more often than one would like to believe.

## Keeping them out of the logs

Most leaks are not break-ins but one line of `console.log(config)`. Two nets:

**A type that hides itself.** `toString`, `toJSON` and `inspect` return `[secret]`. You get the value only through `reveal()`, which is easy to find in a review.

**Redact by field name.** `authorization`, `cookie`, `password`, `token`. Most loggers can do it.

The second net has holes: in `"password is p4ss"` in free text it finds nothing. So do not log bodies at all. Also note URLs with passwords, error messages from drivers, and tools for error tracking.

## Scanner

```
line 1: AWS access key                         ← known form
line 2: looks random (4.6 bits per character)  ← high entropy
line 5: password in URL
```

Run one **before the commit** (gitleaks, trufflehog) and in the pipeline. GitHub's push protection blocks known forms by itself. That is also why good keys have a prefix such as `sk_live_` (Module 02, Topic 10).

## When one has leaked

1. **Replace it, at once.** Deleting the commit is not enough. Bots read public repositories within minutes, and the key is in clones and forks.
2. Invalidate the old one.
3. Look in the logs to see what was done with it.
4. Only then clean up the history, and find out how it happened.

## Rotation without an outage

The trick is a time in which **both** are valid:

| Step | Old token | New token |
|---|---|---|
| 1. Make the new key known everywhere | valid | – |
| 2. Sign with the new key | valid | valid |
| 3. Wait until old tokens have expired, remove the old key | invalid | valid |

Step 1 comes before step 2. Otherwise a server signs with a key that others do not know yet. A **key ID** in the token (`kid`) says which one to use.

Database passwords: two users, A and B. While A is in use, B gets a new password, then you switch over.

## Short-lived

A login that is valid for 15 minutes makes rotation unnecessary, because it happens all the time. Vault and cloud databases create users on demand. If one is stolen, it is worthless shortly afterwards.

## In production

- Separate secrets for each environment *and* each service. Then one leak means one service.
- Narrow rights: the key for reading pictures must not be able to delete them.
- Log each access. An access at an unusual time is a signal.
- What if the secrets manager fails? Keep values in memory, and start only when they are there.
- A list: which secrets do we have, who is responsible, how old is each?

## Common mistakes

- Secrets in the frontend. Everything in the bundle is public, including variables such as `NEXT_PUBLIC_…`.
- In a Docker image: `ARG` and `ENV` stay readable in the layers. Use `--mount=type=secret`.
- As a command line argument. Other processes see it in `ps`.
- Sending it by chat, "just this once".

## Advantages and disadvantages

**Advantages of a secrets manager**

- One place, with rights, log and versions.
- Rotation becomes routine.

**Disadvantages**

- Another critical system that has to be running.
- The first secret remains: how does the service prove itself to the manager? Through the identity of the platform.

## When to use it, and when not

**Use it when**

- A manager: as soon as there is more than one server, or more than one person with access.

**Avoid it when**

- Small projects: the secret store of the hosting platform is enough.
- Do not put ordinary settings in it. Ports and URLs are not secrets.

## Interview questions

**Where do you store secrets?** In a secrets manager, accessed by the identity of the service. Locally in a `.env` that is not in git. Never in the code or the image.

**A key was pushed to a public repository. What do you do?** Replace it at once, invalidate the old one, check its use in the logs, and then deal with history and cause.

## Exercises

1. A key was committed, and removed in the next commit five minutes later. Is everything fine?
2. Why does the new key have to be on all servers before the first one signs with it?

<details><summary>Answers</summary>

1. No. It remains in the history, and may already have been copied. Replace it.
2. Otherwise a server gets a token signed with a key it does not know, and refuses a valid user.
</details>

## Summary

Secrets belong in a secrets manager or the platform's store, separate for each service, with few rights. Better still is an identity with temporary access. Check everything at the start, hide values by type and redact logs. Scan before the commit. Practise rotation with an overlap, and replace a leaked secret at once, rather than deleting the commit.

## Quiz

1. What do you do first with a leaked key?
2. Why is base64 in a Kubernetes `Secret` no protection?
3. What is a `kid` for?
4. Why is a secret in `NEXT_PUBLIC_…` not a secret?
5. What is the advantage of temporary access?

<details><summary>Quiz answers</summary>

1. Replace it and invalidate the old one.
2. It is an encoding that anyone can reverse.
3. It says with which key a token was signed, so that several can be valid at once.
4. The value is in the JavaScript that every visitor loads.
5. A stolen one becomes worthless by itself after a short time.

</details>

## Runnable code

- [code/secrets.ts](code/secrets.ts): A type that hides its value, a check at the start, redacted logs, a scanner for files, a change of key without an outage, and temporary access

---

← [Encryption and TLS in Practice](../10-encryption-and-tls/) · [Dependencies and the Supply Chain](../12-dependencies/) →

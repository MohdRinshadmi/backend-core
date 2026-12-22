# Topic 12 — Dependencies and the Supply Chain

> Most of the code you run was written by strangers. You are responsible for it all the same.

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

A **restaurant and its suppliers**.

The kitchen is spotless. But the flour comes from a mill, the mill buys grain from 40 farms, and nobody in the restaurant knows their names (**transitive dependencies**).

One morning a delivery is poisoned. The restaurant did nothing wrong, and the guests are ill nevertheless.

A careful chef writes down exactly which batch was good, and checks the seal (**lock file with checksum**). They do not cook with flour that was milled an hour ago (**waiting period**). They look twice at "Miller's Flour" instead of "Millers Flour" (**typosquatting**). And they know in which dishes the flour is, should there be a recall (**inventory, SBOM**).

## How attacks work

| Way | Example |
|---|---|
| Maintainer's account taken over | In September 2025, by a phishing mail: `chalk`, `debug` and others, with billions of weekly downloads together |
| A worm | Shai-Hulud, also in September 2025: it stole tokens and published itself through the packages of its victims |
| Trust built up over years | `xz` in 2024: a helpful contributor built in a back door |
| Similar name | `expresss`, `lodahs` |
| Invented name | An AI suggests a package that does not exist. Somebody registers it |
| Internal name | `@company/utils` is suddenly on the public registry as well (*dependency confusion*) |

And then there is the less spectacular, much more frequent case: a **known hole** in an old version that nobody has updated.

What does a malicious package get? Everything your process has: environment variables, files, network. With an **install script** it runs even during `npm install`, on your laptop and on the CI server, before you have started a single line.

## Lock file

`"^1.2.0"` means "1.2.0 or anything newer before 2.0.0". Without a lock file, today's installation can differ from yesterday's. In the script that fetches version 1.2.9, published today, with `steal(process.env)`.

`package-lock.json` records the **exact version and a checksum (SHA-512)** of each package, transitive ones included.

```bash
npm ci        # installs exactly what is in the lock file, or fails
npm install   # may change the lock file
```

In the pipeline and in the Dockerfile: always `npm ci`. Review changes to the lock file in pull requests too.

What the lock file does not help against: a version that was malicious when you locked it.

## Waiting a few days

Most malicious versions are discovered within hours to days. Whoever does not install new versions immediately lets others find out.

```ini
# .npmrc, from npm 11.10
min-release-age=7
```

pnpm (`minimumReleaseAge`) and Yarn (`npmMinimalAgeGate`) offer the same thing. For urgent security updates make an exception, deliberately.

## Install scripts

```bash
npm ci --ignore-scripts
```

Few packages really need one, mostly those that compile or download something. This repository has 32 packages, and 2 with a script (`esbuild` and `fsevents`). pnpm runs them only for packages you have named.

## Before you add a package

1. **Do I need it?** Ten lines of your own are often better than a package with 40 others.
2. **Is it the right one?** Copy the name from the official page, not from memory or from a chat.
3. **Is it alive?** Last release, open issues, number of maintainers.
4. **What does it bring with it?** Look at the number of transitive packages.
5. **What happens if it disappears?**

The script checks three names. `expresss` collects four warnings. And `fast-json-helper` does not exist, so anyone could register it tomorrow.

## Known holes

```bash
npm audit --omit=dev
npm ls parser            # who brings it along?
```

Not every message is urgent. Ask:

- Does it run in **production**, or only while building?
- Do we **reach** the affected function, with input from outside?
- Is it being **exploited** already? (CISA KEV list, EPSS score)

A critical hole in a test tool can wait. A medium one in the parser for every request cannot.

## Updating is part of it

Those who update weekly have small steps. Those who wait two years have a project, precisely on the day on which a hole becomes known. Renovate or Dependabot create pull requests, your tests decide, and the waiting period applies there too.

## The build belongs to it

- GitHub Actions are dependencies as well. Pin them to a **commit** and not to a tag, since tags can be moved.
- Few rights for the CI token (`permissions: contents: read`).
- Publish through *trusted publishing* (OIDC), without a stored token, with **provenance**: proof of which commit a package was built from.
- Base images with a digest, and updated regularly.
- **SBOM**: the list of everything that is inside. On the day of the next Log4Shell you answer "are we affected?" in minutes.

## In production

- The running process gets few rights: container without root, a read-only file system, outgoing network only where needed. Then a malicious package gets less.
- Node can help: `node --permission --allow-fs-read=/app server.js`.
- For the browser: `integrity="sha384-…"` on scripts from foreign servers, or better, host them yourself.

## Common mistakes

- Not committing the lock file.
- `npm audit fix --force`, which can make big version jumps without asking.
- Ignoring 200 warnings because it is always 200. Filter, so that a new one stands out.
- `npx some-tool` without a version: downloads and runs whatever is current.

## Advantages and disadvantages

**Advantages of strict handling**

- Builds are repeatable.
- Most attacks pass you by without your doing anything.

**Disadvantages**

- Updates arrive some days later.
- Maintenance costs time every week.

## When to use it, and when not

**Use it when**

- Lock file, `npm ci` and automatic updates: in each project, from the first day.

**Avoid it when**

- SBOM and provenance can wait in a small project. In companies and for published software they are increasingly required, for example by the EU's Cyber Resilience Act.

## Interview questions

**What does a lock file protect against?** Against unexpected new versions and replaced files. Not against a version that was already malicious when it was added.

**What is dependency confusion?** A package with the name of an internal one appears on the public registry, with a higher version. Wrongly configured tools take that one. Remedy: use a scope of your own, and tie it to the internal registry.

## Exercises

1. `"^2.3.1"`: which are allowed? 2.3.0, 2.9.0, 3.0.0
2. `npm audit` reports a critical hole in a package that only your test runner uses. How urgent?

<details><summary>Answers</summary>

1. Only 2.9.0.
2. Less urgent than in production, as no input from outside gets there. Update it with the next round. But remember that the CI server runs it, and that has secrets too.
</details>

## Summary

Dependencies run with the full rights of your process, and install scripts run even before that. Commit the lock file and use npm ci. Wait some days with new versions, run as few install scripts as possible, and check names before adding. Update weekly in small steps, and judge known holes by whether you can be reached through them. Build and CI belong to the chain as well.

## Quiz

1. What is the difference between `npm ci` and `npm install`?
2. Why is an install script dangerous?
3. What is typosquatting?
4. What does a waiting period bring?
5. What is an SBOM?

<details><summary>Quiz answers</summary>

1. `npm ci` installs exactly the lock file or fails. `npm install` may change it.
2. It runs foreign code as soon as you install, with your rights.
3. A malicious package with a name that resembles a well-known one.
4. Most malicious versions are discovered and removed before you install them.
5. A list of all the components contained in a piece of software.

</details>

## Runnable code

- [code/supply-chain.ts](code/supply-chain.ts): A small registry with a malicious version, the lock file, a waiting period, a check of new names, and a look at this repository's own lock file

---

← [Secrets Management](../11-secrets/) · [Module index](../) →

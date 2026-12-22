# Topic 01 — Threat Modeling

> Before you build defences, ask four questions: what are we building, what can go wrong, what do we do about it, and was that enough?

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

You want to protect your **home against burglars**.

You could buy the most expensive lock for the front door at once. Or you walk around the house first. The front door is fine, but the cellar window has been open since summer (**what can go wrong?**).

Then you decide. Close the window today, a better lock next month, and no guard dog, because the value inside does not justify it (**risk**).

And you rely on more than one thing: lock, light, neighbours and insurance. If one fails, the others are still there (**defence in depth**).

Whoever buys without walking around protects the door that nobody would have used.

## The four questions

1. **What are we building?** A drawing with the parts and the data that flows between them.
2. **What can go wrong?** Go through it systematically, part by part.
3. **What do we do about it?** Fix, reduce, hand over or knowingly accept.
4. **Was it good enough?** Check with tests, and again at the next change.

That takes an hour with a whiteboard for a new feature. It is the cheapest security measure there is, because a mistake in the design costs the most later.

## Trust boundaries

A **trust boundary** is a line where data comes from somebody you trust less than yourself. Most attacks happen there.

```
 internet        │  our servers             │  data
 browser ────────┼──► api ───► worker       │
                 │     └─────────────────────┼──► database
 partner ────────┼──► webhook               │
```

Every arrow across a line needs three answers: *Who is it? May they do this? Is the data in the form I expect?*

Easily overlooked boundaries: files from users, webhooks, messages from a queue that others write to, the answer of a foreign API, dependencies (Topic 12), and values from your own database that a user once typed in (Topic 02).

## STRIDE: six questions per part

| Letter | Danger | Question | Typical answer |
|---|---|---|---|
| **S** | Spoofing | Can someone pretend to be another? | Login, signatures |
| **T** | Tampering | Can someone change data? | Checks on the server, TLS, MACs |
| **R** | Repudiation | Can someone deny what they did? | Audit log |
| **I** | Information disclosure | Can someone read too much? | Access checks, encryption |
| **D** | Denial of service | Can someone stop it? | Limits, timeouts (Module 07) |
| **E** | Elevation of privilege | Can someone do more than allowed? | Authorization, least privilege |

Not every question suits every part. The script derives 32 questions from a small system with 5 parts and 4 flows, and says where to begin: at the 3 flows that cross a boundary.

## What first?

```
risk = likelihood × impact
```

Both are estimates from 1 to 3. The number is not exact, but it gives an order. For each threat there are four honest decisions: **fix**, **reduce**, **transfer** (for example payments to a provider), or **accept**, with a name and a date.

## Principles that help almost always

- **Never trust the client.** Checks in the browser are comfort, and checks on the server are security.
- **Least privilege.** Each part may do only what it needs. The report service has no write access.
- **Deny by default.** What is not explicitly allowed is forbidden.
- **Defence in depth.** Every layer will have a bug one day.
- **Fail safely.** If the permission service does not answer, the answer is no.
- **Keep it small.** What does not exist cannot be attacked: unused endpoints, old versions, stored data that nobody needs.

### Why several layers?

In the script, the same attack runs against three defences in all combinations: checking the input, query parameters, and a database role that cannot see the user table.

| Layers on | Result |
|---|---|
| None | Password hashes leaked |
| Any one of the three | Stopped |
| All three | Stopped, and two may fail |

One out of eight combinations leaks. That does not mean that one layer is enough. It means that a mistake in one is no catastrophe.

## In production

- Do it at the start of a feature, and write the result where the code is: a `THREATS.md` or a ticket per threat.
- Ask in every pull request: does this add a new arrow across a boundary?
- Think through the incident too. How do you notice it? Who is called? How do you block all sessions?
- Offer a way to report problems: `/.well-known/security.txt`.

## Common mistakes

- Only thinking of hackers from outside. Employees, former employees and stolen laptops count as well.
- One big workshop a year, instead of a small one per feature.
- A list of threats without an owner.
- "Nobody will find that." Scanners find everything, usually within hours.

## Advantages and disadvantages

**Advantages**

- Finds mistakes in the design, which no scanner sees.
- Puts effort where the risk is.
- The whole team learns how the system works.

**Disadvantages**

- Takes time before anything is visible.
- Depends on the people in the room. It is never complete.

## When to use it, and when not

**Use it when**

- New features with logins, money, personal data, uploads or foreign systems.
- The architecture changes.

**Avoid it when**

- Changing a text or a colour. One question is enough: does it touch a boundary?

## Interview questions

**What is a trust boundary?** A place where data passes from a less trusted zone into a more trusted one. There you authenticate, authorize and validate.

**What is defence in depth?** Several independent layers, so that a mistake in one does not lead straight to damage. Example: parameters in queries, plus a database role with few rights.

## Exercises

1. A shop gets the message "order 17 is paid" through a webhook. Which STRIDE letter comes first, and what is the answer?
2. Threat A: likelihood 3, impact 1. Threat B: likelihood 2, impact 3. Which first?

<details><summary>Answers</summary>

1. S, spoofing: anyone could send the message. Check the signature (Module 03, Topic 10).
2. B, with 6 against 3.
</details>

## Summary

Threat modeling asks four questions: what are we building, what can go wrong, what do we do, and was it enough. Draw the data flows, mark the trust boundaries, and go through STRIDE there. Rank by likelihood and impact, and decide openly. Build in several layers, with few rights and a "no" by default, because every single defence fails at some point.

## Quiz

1. Which are the four questions?
2. What does the I in STRIDE stand for?
3. What does "deny by default" mean?
4. Why is checking in the browser not enough?
5. Which four decisions are there for a threat?

<details><summary>Quiz answers</summary>

1. What are we building, what can go wrong, what do we do about it, was it good enough.
2. Information disclosure: someone reads what they should not.
3. Everything that is not explicitly allowed is refused.
4. Attackers do not use your page. They send requests directly.
5. Fix, reduce, transfer, accept.

</details>

## Runnable code

- [code/threat-model.ts](code/threat-model.ts): A threat model as data with the STRIDE questions and a ranking, and one attack against all eight combinations of three defences

---

← [Module index](../) · [Injection](../02-injection/) →

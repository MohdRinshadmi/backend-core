# Topic 01 — Layers, Ports and Adapters

> Keep the rules of your business separate from the tools you happen to use. Then you can change either one without breaking the other.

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

A **wall socket and its plug**.

A lamp does not care whether the power comes from wind, gas or the sun. It needs "230 volts from this shape" (the **port**). The power station does not know about lamps either. Abroad you add a travel **adapter**, and the lamp stays the same.

Now imagine a lamp soldered to one particular power station. That is a signup rule written directly on top of one database and one email provider.

## The problem

```ts
app.post("/users", async (req, res) => {
  if (!req.body.email.includes("@")) return res.status(400).end();
  const { rows } = await pool.query("SELECT 1 FROM users WHERE email = $1", [req.body.email]);
  if (rows.length) return res.status(409).end();
  await pool.query("INSERT INTO users …");
  await sendgrid.send({ to: req.body.email, … });
  res.status(201).end();
});
```

HTTP, SQL, email and the actual rule ("one account per email") are knotted together. You cannot test the rule without a database, reuse it in a script, or change the email provider without touching the signup code.

## Three layers

| Layer | Knows about | Example |
|---|---|---|
| **Transport** | HTTP, queues, command line | Parse the request, choose a status code |
| **Application / domain** | Business rules only | "One account per email" |
| **Infrastructure** | Databases, providers, files | SQL, Redis, email API |

A request goes down through the layers, and the answer comes back up.

## Ports and adapters

Plain layers have one weakness: the business layer imports the database layer, so it depends on it. **Turn the dependency round.** The core says what it needs as an interface (a **port**). The outside provides it (an **adapter**).

```
        HTTP handler ─┐                       ┌─ PostgresUsers
        CLI command ──┼─► registerUser() ─────┼─ MemoryUsers (tests)
        Queue worker ─┘      core             └─ SmtpMailer
              drives the core        the core is served by these
   all arrows of "imports" point towards the core
```

This is called **hexagonal architecture**. Clean Architecture and Onion Architecture express the same rule: *dependencies point inwards*.

## Code

```ts
// core: no imports from frameworks or drivers
export interface UserStore { add(u: User): Promise<"added" | "email_taken">; }
export interface Mailer { queueWelcome(to: string): Promise<void>; }

export const makeRegister = (deps: { users: UserStore; mailer: Mailer; newId: () => string }) =>
  async (input: { email: string }) => {
    const email = input.email.trim().toLowerCase();
    if ((await deps.users.add({ id: deps.newId(), email })) === "email_taken") return { ok: false, reason: "email_taken" } as const;
    await deps.mailer.queueWelcome(email);
    return { ok: true } as const;
  };

// main.ts, the "composition root": the only place that knows everybody
const register = makeRegister({ users: new PostgresUsers(pool), mailer: new SmtpMailer(), newId: randomUUID });
```

Passing dependencies in as arguments is **dependency injection**. You do not need a framework for it.

## In production

- **Organise folders by feature first** (`orders/`, `users/`), then by layer inside. With `controllers/`, `services/` and `models/` at the top, each change touches every folder.
- Enforce the import direction with a linter (`eslint-plugin-boundaries`, `dependency-cruiser`). Rules that exist only in a document are broken within months.
- Run the same **contract test** against the real adapter and the fake one. Otherwise the fake drifts, and your fast tests prove nothing.
- Start transactions in the application layer, through a port such as `unitOfWork(fn)`, so a use case can be atomic without knowing SQL.

## Common mistakes

- An interface for everything, each with a single implementation, "for flexibility". Add ports at real borders: databases, networks, time, randomness.
- "Service" classes that only pass the call on to a repository. If there is no rule, a handler may query directly.
- HTTP leaking inwards: a use case that throws `new HttpError(409)` or takes `req`.
- Database rows used as domain objects and as API responses. One new column then changes all three.

## Advantages and disadvantages

**Advantages**

- Rules can be tested in milliseconds, without a database or network.
- Databases, providers and frameworks can be exchanged one at a time.
- New developers find the rules in one place.

**Disadvantages**

- More files, and mapping between shapes.
- Too much abstraction hides simple things.

## When to use it, and when not

**Use it when**

- The system has real rules, will live for years, or has several entry points (API, worker, CLI).

**Avoid it when**

- Small CRUD services, prototypes, and scripts.
- Do not add an interface for code that will never have a second implementation and is easy to test as it is.

## Interview questions

**What is dependency inversion?** High-level code defines the interface it needs, and low-level code implements it. The import points from detail to rule, not the other way.

**When is this overkill?** For small CRUD services with hardly any rules. Two layers, or one, are easier to read.

## Exercises

1. Which layer: choosing 404 or 403; "orders over £500 need approval"; retrying a lock conflict?
2. How do you test a rule that depends on today's date?

<details><summary>Answers</summary>

1. Transport; core; infrastructure, or a wrapper around the use case.
2. Pass a clock in as a port. The test gives a fixed time.
</details>

## Summary

Separate transport, rules and infrastructure. Let the core define interfaces for what it needs, and let the outside implement them, so that all imports point inwards. Connect everything in one place. Group folders by feature, keep fakes honest with contract tests, and leave the layers out where there are no rules.

## Quiz

1. In which direction should imports point?
2. What is a port?
3. What is an adapter?
4. Where are all parts connected?
5. What keeps a fake in step with the real adapter?

<details><summary>Quiz answers</summary>

1. Inwards, towards the business rules.
2. An interface that the core defines for something it needs.
3. Code that implements a port with a real tool, or connects an input such as HTTP.
4. In the composition root, usually `main.ts`.
5. Running the same contract tests against both.

</details>

## Runnable code

- [code/ports-and-adapters.ts](code/ports-and-adapters.ts): One use case with two stores and an HTTP adapter, and a contract test that keeps the fake honest

---

← [Module index](../) · [Domain-Driven Design](../02-domain-driven-design/) →

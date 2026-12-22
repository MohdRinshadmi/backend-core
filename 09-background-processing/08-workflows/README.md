# Topic 08 — Workflows

> Several jobs that belong together: one after another, in parallel, or with three days of sleep in between.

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

A **recipe that several people cook together**.

Some steps follow each other: first chop, then fry (**chain**). Others run in parallel: one person peels potatoes, another washes the salad (**fan-out**). Dinner is served when *all* are ready (**fan-in**).

On the fridge there is a list on which every finished step is ticked off (**stored steps**). If the cook has to leave, the next one reads the list from the top, skips everything with a tick, and continues at the first one without (**replay**).

"Let the dough rest overnight" does not mean that somebody stands next to it. They write a time on the list and go home (**durable sleep**).

## Chains

```
order paid ──► create invoice ──► send mail ──► wait 3 days ──► ask for a review
```

The simplest form: each job adds the next one, **in the same transaction** in which it marks itself as done. Then the chain never breaks.

```sql
BEGIN;
UPDATE jobs SET state = 'done' WHERE id = $1 AND attempts = $2 AND state = 'running';   -- 0 rows? ROLLBACK
INSERT INTO jobs (type, payload) VALUES ('invoice.mail', $3);
COMMIT;
```

This is fine for two or three steps. With more, nobody knows the whole process any more: it is spread over eight files, and "where does order 42 stand?" has no answer.

## Parallel: fan-out and fan-in

An album has 300 photos. One job per photo, then one zip file.

Fan-out is easy. The difficult question is **who notices that the last part is done?**

| Attempt | Problem |
|---|---|
| A counter `done = done + 1` | A photo delivered twice counts twice. The zip is created with **one missing** |
| Each looks "are all done?" in its own transaction | Two finish at once, neither sees the other, and **nobody** creates the zip |
| **Mark each part, lock the album, then count the open ones** | Correct |

```sql
BEGIN;
SELECT 1 FROM albums WHERE id = $1 FOR UPDATE;                    -- one after another
UPDATE parts SET done = true WHERE album_id = $1 AND part = $2;   -- twice does no harm
SELECT count(*) FROM parts WHERE album_id = $1 AND NOT done;      -- 0? Then:
INSERT INTO jobs (type, unique_key) VALUES ('zip', 'zip:' || $1) ON CONFLICT DO NOTHING;
COMMIT;
```

And decide beforehand: what if one photo fails for good? Zip without it, or stop everything? Both are right, depending on the case. Waiting for ever is the only wrong answer.

BullMQ offers this ready-made. The parent waits until all children have finished:

```ts
await new FlowProducer({ connection }).add({
  name: "zip", queueName: "albums",
  children: photos.map((p) => ({ name: "thumb", queueName: "images", data: p, opts: { failParentOnFailure: true } })),
});
```

## Durable execution

For longer processes there is a more elegant idea. You write **ordinary code**, and an engine remembers every finished step:

```ts
async function onboarding(ctx, { email }) {
  const account = await ctx.step("create account", (key) => crm.create(email, { key }));
  await ctx.step("welcome mail", (key) => mail.send(email, "welcome", { key }));
  await ctx.sleep("three days", 3 * DAY);
  await ctx.step("tips mail", (key) => mail.send(email, "tips", { key }));
}
```

How can a function survive a crash? Through **replay**:

1. Before each step, the engine looks in its table. If there is a result, it returns that *without* running the step.
2. If not, it runs the step and stores the result.
3. After a crash, the function simply starts again from the top. In no time it has passed all finished steps, and continues where it stopped.

The script has such an engine in about 30 lines, and kills it at each of eight points:

```
crash at                          calls   effects
create account done, not saved        4   3
create account saved                  3   3
…
```

If it dies *between* doing and saving, the step is called twice. So here too, each step needs an **idempotency key**. The engine provides it: `workflow ID + name of the step`.

`sleep` does not occupy a worker. The engine stores the wake-up time and ends. Three days later, the function is replayed and goes on.

## The price: deterministic code

Because the code runs again from the top, it has to take **the same path** every time.

| Not allowed outside a step | Instead |
|---|---|
| `Math.random()`, `randomUUID()` | Inside a step: the result is stored |
| `Date.now()` | Inside a step, or the time from the engine |
| `fetch`, database | Inside a step |

And **changes to the code** are tricky. While 5,000 workflows sleep, you insert a new step in front of "charge". On waking up, the stored steps no longer match the code. The engine in the script notices this, and refuses.

Solutions: new workflows use the new version and the old ones finish with the old one, or the code asks which version the workflow was started with.

## Workflow or saga?

They complement each other. A **saga** (Module 06, Topic 09) says what is to be *undone* after an error. Durable execution says how the process *remembers where it was*. In an engine, a saga is simply a `try/catch` with compensating steps.

## Which tool?

| | |
|---|---|
| 2–3 steps | Jobs that add the next one |
| Fan-out with one end | BullMQ flows, or a table with parts |
| Durable functions in your own database | DBOS |
| As a service or separate server | Temporal, Inngest, Restate, AWS Step Functions |

Temporal is the most complete, and a whole system to learn and operate. It pays off with many processes that take days or cross many services.

## In production

- Give every workflow a meaningful ID such as `onboarding:user_42`. It prevents double starts, and support can find it.
- Show status, current step and last error in an admin page.
- Set a limit for the whole. A workflow that has been waiting since March is an error.
- Keep steps small, with one effect each. Results are stored, so return IDs and not files.
- Waiting for people ("approval by the boss") is a step that ends through an event. Plan what happens if nobody ever answers.

## Common mistakes

- Holding a worker with `await sleep(3 days)`.
- A counter for fan-in.
- One job with eight effects. A retry because of the last one repeats the first seven.
- Introducing an engine for two steps.

## Advantages and disadvantages

**Advantages**

- The whole process can be read in one place.
- Crashes, deploys and long waits are nothing special.
- You can see where every case stands.

**Disadvantages**

- Code must be deterministic, and versions need care.
- One more concept, and often one more system.
- Every step is a write to the database.

## When to use it, and when not

**Use it when**

- Processes with several steps, long waits or people involved.
- Fan-out whose end matters.

**Avoid it when**

- One or two steps. A job that adds the next one is enough.
- Steps that run thousands of times a second.

## Interview questions

**How does durable execution survive a crash?** The results of finished steps are stored. After a restart, the function runs from the top, gets the stored results for finished steps, and goes on at the first one that is missing.

**How do you notice that all of 300 parallel jobs are done?** Mark each part, count the open ones under a lock, and whoever sees zero adds the final job with a unique key. No counter, since duplicates would falsify it.

## Exercises

1. A workflow contains `if (Math.random() < 0.5) await ctx.step("A", …) else await ctx.step("B", …)`. What happens after a crash?
2. Why does the engine give every step a key?

<details><summary>Answers</summary>

1. The replay may take the other branch. The stored step does not fit any more, and the engine reports an error. The random choice belongs in a step.
2. It may die after the effect but before saving. Then the step is called again, and the outside system recognises the key.
</details>

## Summary

Let short chains add the next job in the same transaction. With fan-in, mark parts and count the open ones under a lock, rather than incrementing a counter. For longer processes, durable execution stores the result of each step, and replays the function after a crash. For that, the code has to be deterministic, every step needs a key, and changes need versions. Sleeping takes up no worker.

## Quiz

1. What is fan-in?
2. Why does a counter go wrong there?
3. What happens in a replay?
4. Why may a workflow not call `Date.now()` directly?
5. What does a durable sleep cost while it lasts?

<details><summary>Quiz answers</summary>

1. Waiting until all parallel parts are done, and then continuing once.
2. A job delivered twice is counted twice.
3. The function runs from the top, and finished steps return their stored results.
4. The replay would get a different value, and perhaps take a different path.
5. A row in a table, and no worker.

</details>

## Runnable code

- [code/durable.ts](code/durable.ts): A small engine for durable execution, killed at every possible point, then changed code, and fan-in with and without double counting

---

← [Priorities and Fairness](../07-priorities-and-fairness/) · [Operating Workers](../09-operating-workers/) →

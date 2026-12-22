# Topic 11 — Event Sourcing

> Do not store the present state. Store everything that has happened, and calculate the state from it.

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

**Chess.** A photo of the board shows the present state. The **list of moves** shows everything: you can recreate the board at any moment, see where the game was lost, and replay it years later with new knowledge.

From the moves you always get the photo. From the photo you never get the moves.

If someone made a wrong entry, you do not tear out the page. You write a correction below.

For a long game, you paste in a photo now and then (**snapshot**), so as not to start from move one each time. But the list remains what counts.

## The idea

```
Usual:            accounts:  id 7, balance 70

Event sourcing:   1  AccountOpened   { owner: "Ada" }
                  2  Deposited       { amount: 100 }
                  3  Withdrawn       { amount: 30 }       → balance = 0 + 100 − 30 = 70
```

The events are the truth. Balance, lists and reports are results that can be thrown away and calculated again. Bookkeepers have worked like this for 500 years: nobody rubs out an entry. A mistake is corrected by a new one.

## How it works

```ts
const decide = (state, command) => events;         // checks the rules, says what happens
const evolve = (state, event) => newState;         // only calculates, never refuses

const state = events.reduce(evolve, initial);
```

1. Load the events of one aggregate (its **stream**).
2. Calculate the state with `evolve`.
3. `decide` checks the command, and returns new events.
4. Append them, **if nobody else has appended meanwhile**.

Step 4 is an optimistic lock. The unique key `(stream, version)` does the work:

```sql
CREATE TABLE events (
  position bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- order over everything
  stream   text NOT NULL,                                     -- "account-7"
  version  int  NOT NULL,                                     -- 1, 2, 3 … in this stream
  type     text NOT NULL,
  data     jsonb NOT NULL,
  metadata jsonb NOT NULL,                                    -- who, when, trace ID
  at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (stream, version)
);
```

## Reading

You cannot ask "all accounts over £1,000" of the events. That needs projections (Topic 10). **Event sourcing therefore practically always includes CQRS**, with its delay.

## Snapshots

A stream with 50,000 events takes long to load. Store the state every few hundred events, and continue from there. A snapshot is only a cache: it can be deleted at any time. Often there is a better way: shorter streams. Accountants close the year and begin again with an opening balance.

## Old events

Events stay for ever, while code changes. Never alter stored events. Instead:

- Add optional fields, with a default when reading.
- **Upcasting**: translate version 1 into version 2 when loading.
- For a real break, a new event type.

## Deleting personal data

Events cannot be changed, and the law demands deletion. Either keep personal data outside and refer to it by ID, or encrypt it with a key per person, and delete the key.

## In production

- It is a decision for **one** part of the system, such as accounts or orders. Not for everything.
- Events have the names of the business: `AddressCorrected` and `CustomerMoved` may lead to the same new address, and are still different facts. That is the gain. `AddressUpdated` throws it away.
- Try a full rebuild regularly and note the time. If it takes three days, you cannot use it in an emergency.

## Common mistakes

- Rules in `evolve`. Old events must always be loadable, even if today's rules would refuse them.
- `evolve` that asks for the time or another service. The result would be different each time.
- Publishing the internal events to other teams. Then you can never change them. Publish separate ones (Topic 07).
- Event sourcing because an audit log is wanted. An audit table is much cheaper.

## Advantages and disadvantages

**Advantages**

- Nothing is lost: every state in the past can be recreated.
- New questions can be answered about old data.
- Why something happened is stored, and not only what.

**Disadvantages**

- Unusual, with a long learning curve.
- Queries need projections, with delay.
- Old event versions and deletion rules accompany you for ever.

## When to use it, and when not

**Use it when**

- The history itself has value: accounts, orders, insurance, medical files, games.
- Auditors must be able to reconstruct how a result came about.

**Avoid it when**

- CRUD, content management, settings.
- If only an audit log is needed.
- For the whole system at once.

## Interview questions

**What are the advantages?** Complete history, answers about the past, new analyses of old data, and errors that can be traced exactly.

**Event sourcing or event-driven?** Event-driven means that parts communicate by events. Event sourcing means that one part stores its own state as events. One is possible without the other.

## Exercises

1. Which events does a shopping cart have? Which question can you then answer that a table with the current contents cannot?
2. A wrong deposit of £1,000 instead of £100 was stored. How is it corrected?

<details><summary>Answers</summary>

1. `ItemAdded`, `ItemRemoved`, `QuantityChanged`, `CheckedOut`. For example: what do people often remove again shortly before paying?
2. With a new event, `DepositCorrected { amount: -900, reason }`. The old one stays.
</details>

## Summary

With event sourcing, the events are the truth and the state is calculated from them. Decide checks rules and creates events, evolve applies them. Append with an expected version, build projections for queries, and use snapshots only as a cache. Never change old events: translate them when reading. Use it where history has real value.

## Quiz

1. What is stored in event sourcing?
2. Which function may refuse?
3. What prevents two simultaneous changes to one stream?
4. What is a snapshot?
5. How is a mistake corrected?

<details><summary>Quiz answers</summary>

1. All events. The state is calculated from them.
2. `decide`. `evolve` must always accept stored events.
3. The unique key of stream and version.
4. A stored intermediate state that shortens loading and can be deleted.
5. With a new event.

</details>

## Runnable code

- [code/event-store.ts](code/event-store.ts): An account stored as events: rules, version conflicts, time travel, snapshots, old event versions and a new report

---

← [CQRS](../10-cqrs/) · [Module index](../) →

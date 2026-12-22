# Event-Driven Architecture — Cheat Sheet

| Question | Choice |
|---|---|
| Needs the answer now? | Call |
| Exactly one should do work? | Command on a queue |
| Others may be interested? | Event |
| More than 3–4 steps, with a way back? | Orchestrated saga |

```ts
type Event<T extends string, D> = { id: string; type: T; version: number; subject: string; sequence: number; occurredAt: string; traceId: string; data: D };

// receiver: repeats and wrong order do no harm
function apply(e: Event<string, Product>) {
  db.run(`INSERT INTO product_copy (id, seq, name, price) VALUES (?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET seq = excluded.seq, name = excluded.name, price = excluded.price
          WHERE excluded.seq > product_copy.seq`, …);
}
```

**Compatible:** new optional field · new event type. **Not compatible:** removing, renaming, other meaning, other unit, optional field becomes required.

**Entry in the catalogue:** name · meaning in one sentence · when exactly · key · example · publisher · receivers · contains personal data?

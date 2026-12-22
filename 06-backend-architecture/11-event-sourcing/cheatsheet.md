# Event Sourcing — Cheat Sheet

```ts
type State = { status: "none" | "open" | "closed"; balance: number };
const evolve = (s: State, e: Event): State => {
  switch (e.type) {
    case "Opened": return { status: "open", balance: 0 };
    case "Deposited": return { ...s, balance: s.balance + e.amount };
    case "Withdrawn": return { ...s, balance: s.balance - e.amount };
    case "Closed": return { ...s, status: "closed" };
  }
};
```

```sql
-- append: fails if someone else was quicker
INSERT INTO events (stream, version, type, data) VALUES ('account-7', 4, 'Withdrawn', '{"amount": 30}');
-- the state on 31 January
SELECT * FROM events WHERE stream = 'account-7' AND at < '2026-02-01' ORDER BY version;
```

| Need | Cheaper alternative |
|---|---|
| Who changed what, and when? | Audit table, by trigger |
| State in the past | Tables with `valid_from` and `valid_to` |
| Inform others | Outbox |
| All of these, and history is the core of the business | Event sourcing |

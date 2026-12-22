# Relational Modeling — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/01-relational-modeling/code/booking.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [booking.ts](booking.ts) | A cinema schema whose constraints refuse double bookings, wrong seats and impossible states |

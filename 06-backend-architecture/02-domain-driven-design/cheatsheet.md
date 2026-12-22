# Domain-Driven Design — Cheat Sheet

```ts
class Money {                                             // value object
  private constructor(readonly minor: number, readonly currency: string) {}
  static of(minor: number, currency: string) {
    if (!Number.isSafeInteger(minor)) throw new Error("not a whole amount");
    return new Money(minor, currency);
  }
  plus(o: Money) { if (o.currency !== this.currency) throw new Error("currency"); return Money.of(this.minor + o.minor, this.currency); }
}

type OrderId = string & { readonly __brand: "OrderId" };  // cannot be mixed up with a CustomerId

type Order =                                              // states as types
  | { status: "draft"; lines: Line[] }
  | { status: "submitted"; lines: Line[]; submittedAt: Date }
  | { status: "cancelled"; reason: string };
```

| Question | Answer is yes → |
|---|---|
| Does the word mean something else there? | Another context |
| Must both be correct in the same moment? | One aggregate |
| Are two equal ones interchangeable? | Value object |
| Did something happen that others care about? | Domain event |

# Domain-Driven Design — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Recognise

**1.** Value; entity; value; entity.

**2.** It speaks no business language and checks no rule. `order.cancel(reason)` does both.

**3.** To the catalogue a title with an author. To lending one physical copy with a barcode.

## B. Build

**4.** One: `addLine`. The getter returns a copy, so pushing to it changes nothing inside.

**5.** In `addLine`, look for an existing line with the same SKU and replace it with one that has the sum. Check the credit limit on the new total.

**6.** Check `start < end` when creating. `overlaps` is `this.start < o.end && o.start < this.end`.

**7.** A union type with `status` as discriminator. Only the `dispatched` variant has the field.

## C. Reason

**8.** Every change loads thousands of orders, and two people editing different orders collide on the version. Make `Order` its own aggregate.

**9.** Either a small aggregate per customer that counts open orders, or accept a short overshoot and correct it afterwards. Ask the business how strict it is.

**10.** In the adapter for that supplier. It translates to your terms, and no other file knows the name.

# Keeping the Index in Sync — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Crashes cause repetitions, and several lines for the same product deliver the same current state. Whatever is not newer is refused, so nothing can go backwards.

**2.** The process dies between the two writes. Or an older write arrives after a newer one.

**3.** From the beginning, each change goes to both indexes, and versions decide who wins against the copied pages.

## B. Build

**4.** `new Set` over the product numbers of a batch. The more often the same products change, the more it saves. Lines are deleted all the same.

**5.** If a product is missing from v1 because of an earlier lost write, it is missing from v2 as well.

**6.** Two lists sorted by ID, always move on the one with the smaller ID. Only on the left: missing. Only on the right: ghost. The same ID with different versions: out of date.

**7.** `INSERT INTO outbox (kind, ref) SELECT 'product', id FROM products WHERE brand_id = $1`, and in the same transaction raise `version` for these products.

## C. Reason

**8.** A document does not fit the mapping, and blocks everything behind it. Put it into the dead-letter queue with an alarm, and go on with the others.

**9.** Then changes become visible after up to a day, and the comparison has to repair an enormous amount each night. The outbox is the rule, the comparison the safety net.

**10.** The delay is normal. It only becomes an error if somebody can buy it. Load the stock for the displayed hits from the database, and check again when ordering.

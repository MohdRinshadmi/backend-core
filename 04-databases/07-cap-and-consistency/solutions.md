# CAP and Consistency Models — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** R=1, W=1 and R=1, W=2 do. R=2, W=2 and R=1, W=3 do not, because R + W > N.

**2.** Four need a majority of three, so they also survive just one failure, at more cost.

**3.** It is an accepted choice: the page may be a little old, while the checkout checks strictly.

## B. Build

**4.** CP refuses, since it cannot reach a majority. AP accepts, and both sides later hold different values.

**5.** After choosing the newest version among the R replies, write it back to those replicas that returned an older one.

**6.** Keep two counters, one for additions and one for subtractions. The value is their difference. This is a PN-counter.

**7.** Take the union of items and the higher quantity. A removed item may come back, unless removals are recorded too (tombstones).

## C. Reason

**8.** Linearizable; eventual; serializable transaction; eventual.

**9.** Each write would wait for a round trip of more than 100 ms, and a broken link would stop writes. Keep one home region per customer instead.

**10.** No. The cache may serve old values. The weakest part on the read path decides.

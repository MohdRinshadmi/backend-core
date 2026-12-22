# Sagas — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Delivery, payment, stock: the reverse of the way there. Delivery is included although it refused, because the same code also has to cover a step whose result is unknown. Undoing something that never happened does no harm.

**2.** Cancel it; deduct them, with a rule for points already spent; none, only a second message.

**3.** Nobody would know of the saga. The stock would stay reserved, and the customer charged, without an order.

## B. Build

**4.** Store `started_at`. When resuming, switch to `compensating` if it is older, unless the pivot has been passed.

**5.** Mark it as repeatable. If it fails, it is never compensated but repeated with growing pauses, and an alarm is raised after many attempts.

**6.** Store the key as cancelled in any case. If a charge with the same key arrives later, refuse it.

**7.** Count the points where the process could stop, run the saga once for each, stop there, resume, and check that the final state is either complete or completely undone. The script does this.

## C. Reason

**8.** It is the missing isolation. Acceptable if reservations are short. Show "currently reserved", if it matters.

**9.** Yes. Cancelling an authorisation is cheap and often invisible to the customer. Capture then becomes the pivot.

**10.** Whether they should be one service with one transaction.

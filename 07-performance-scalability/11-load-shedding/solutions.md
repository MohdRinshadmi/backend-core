# Load Shedding and Backpressure — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It falls towards zero. After a few seconds, every request waits longer than the client does, so all the work is for nothing.

**2.** The limited one is fine immediately. The unlimited one first has to work through the whole queue.

**3.** TCP backlog, event loop, waiting list of the pool, locks in the database, disk.

## B. Build

**4.** Counter of active ones, array of waiting ones. Full → 503. When one finishes, take the next, but skip those whose time has run out.

**5.** Limit by priority: 4 up to 60%, 3 up to 75%, 2 up to 90%, 1 up to 100%.

**6.** Check `req.destroyed` or the deadline before starting, and pass on an `AbortSignal` to all calls.

**7.** Use a load test with a fixed rate, and count only answers within the time limit. The curve should rise and then stay flat.

## C. Reason

**8.** For example: turn off recommendations, product pages only from the cache, waiting room in front of the checkout.

**9.** Without a limit *all* fail under overload. The question is not whether, but which ones, and whether we decide.

**10.** It depends. Password mails: newest first, and drop the expired ones. Invoices: oldest first, as none may be lost.

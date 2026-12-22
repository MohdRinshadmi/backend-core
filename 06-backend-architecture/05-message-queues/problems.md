# Message Queues — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Complete worker library
Receive in batches, limited concurrency, automatic extension, backoff, DLQ, clean shutdown and metrics. Test it by killing the process at random moments.

## 2. Fair queue
One customer queues 100,000 jobs, another one job. Nobody should wait for the first customer's jobs to finish.

**Hint:** one queue per customer, served in turn, or a limit of running jobs per customer.

## 3. Compare
Measure throughput and delay of a Postgres queue with 1, 5 and 20 workers, with and without `SKIP LOCKED`. Where is the limit?

## 4. Tool for the DLQ
A command-line tool: list by error, show one, edit, send back, delete. With a log of who did what.

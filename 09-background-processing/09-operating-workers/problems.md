# Operating Workers — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A deploy under load
Docker Compose with a worker, 100 jobs per second, and a deploy every 30 s. Show that no job is lost or delayed by more than 2 s. Then remove the SIGTERM handler and compare.

## 2. Autoscaler
A control loop that every 15 s sets the number of workers by the time to clear, with a lower and an upper limit, and without swinging back and forth.

**Hint:** scale up quickly, scale down slowly.

## 3. Dashboard
One page with four curves that answers: is everybody being served in time? What do you leave out?

## 4. The last exercise of the module
Build a small but complete job system for a shop: jobs in Postgres in the same transaction, two queues, retries with dead letters, a nightly report, an export with checkpoint and progress, and workers that can be replaced at any time. Kill processes at random for ten minutes, and then prove that every order had exactly one confirmation mail.

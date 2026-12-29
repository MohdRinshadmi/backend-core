# Resources and Autoscaling — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/resources.ts`. Why does 1 CPU throttle and 2 CPU not, although the pod uses only 0.65 CPU on average?
2. Why is the first memory case killed without an error message, and the third crashes with one?
3. Why does the HPA without a window end with fewer pods on average, but more overload?

## B. Build

4. In part 1, make the helper threads 6 instead of 3. What happens with a 2 CPU limit?
5. In part 2, find the highest `--max-old-space-size` that is still fine with 300 MiB live data in 512 MiB.
6. In part 3, change the target from 60% to 90%. Count overloaded minutes and average pods.
7. Write an HPA for a queue worker that scales on the length of a queue (external metric), 1 to 20 replicas.

## C. Reason

8. A pod's dashboard shows 40% CPU, but users report slow responses every few seconds. What do you check?
9. Finance asks you to cut the cluster cost by 30%. Where do you look first?
10. During a big sale, the HPA scales from 10 to 40 pods, and then the database falls over. What went wrong, and what do you change?

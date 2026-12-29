# Capacity Planning — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/capacity.ts`. Why does throughput hardly grow beyond a few concurrent requests?
2. In part 2, why is the gap between 90% and 95% so much bigger than between 50% and 55%?
3. In part 3, why must the 90 instances be spread evenly across zones?

## B. Build

4. Change part 1's handler to wait 20 ms on a timer instead of using CPU. How does the curve change, and why?
5. Add a row to part 3 for 4 zones. How many instances?
6. In part 4, add a Black Friday peak of 2× the trend in month 23. When must the upgrade start now?
7. Add p99 to the theory column of part 2 (for this queue, p99 ≈ 4.6 × mean).

## C. Reason

8. Your service autoscales. Do you still need capacity planning?
9. CPU is at 20% but latency is bad at peak. What could be the real limit?
10. Finance wants to cut capacity by 30%. What numbers do you bring to the meeting?

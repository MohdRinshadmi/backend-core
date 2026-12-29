# Dashboards — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/dashboards.ts`. Why does the total error rate stay below 0.5% while checkout fails 9% of the time?
2. Why does the average wait grow twenty-fold between 70% and 95% utilization?
3. Why does the 30-second spike show as 0.9% in the weekly view?

## B. Build

4. In part 1, add a business panel: orders per minute (successful checkouts). How does the checkout problem show there?
5. In part 2, double the pool to 20 connections at the same arrival rate. What happens to the wait at what was 95%?
6. In part 3, add a "max over each step of the 1-minute error rate" line. What does the weekly view show now?
7. Sketch the standard dashboard for your service: list each panel, its query and why it is there.

## C. Reason

8. The CPU panel shows 60% on all pods, and users complain about latency. Which panels should have been there?
9. A team has 34 dashboards for one service. Nobody knows which one to open during an incident. What do you do?
10. In the weekly review, the graphs look calm, but there were three short outages. How did they hide, and how do you prevent it?

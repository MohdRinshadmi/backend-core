# Log Aggregation — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/log-pipeline.ts`. Why does an agent outage of 2 minutes lose lines at 3,000 lines/s, but not 1 minute at 1,000?
2. Why does the Loki-like query read almost 20,000 lines to find 12?
3. Why does adding `user_id` as a label make the compressed size ten times larger?

## B. Build

4. In part 1, add a disk buffer in the agent of 1 GB for backend outages. Does it help when the agent itself is down?
5. In part 3, add `route` as a fourth label. How many streams, how many bytes, and how many lines does the query read now?
6. Write a multiline rule for the text log in part 2 that joins indented lines to the previous one. Which line format would still break it?
7. Write the LogQL query: errors per minute by route for the `api` service, from JSON logs.

## C. Reason

8. Your log bill doubled last month. How do you find out why, and what do you do?
9. Security wants all logs kept for 2 years. What do you propose?
10. A team wants to alert on the log line "payment failed". What are the risks, and what would you suggest?

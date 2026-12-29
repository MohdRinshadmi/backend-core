# Distributed Tracing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/tracing.ts`. Why does the trace have exactly 11 spans?
2. Why is `orders: GET /stock` longer than `inventory: GET /stock`?
3. Why do 4 independently sampling services produce no complete trace?

## B. Build

4. Add a `status` field to spans and let payments fail 20% of the time. Mark the error on the span and on all its ancestors' traces.
5. Add retries to the orders client: on failure, try once more. How does the waterfall show it?
6. Add a "queue" between orders and a new `email` service: orders writes a message with the traceparent in its headers, and the email worker reads it later. Does the trace stay whole?
7. Implement tail sampling: buffer spans per trace ID, and when the root span ends, keep the trace if it has an error or took over 200 ms, or with 5% chance.

## C. Reason

8. Your traces always end at the API gateway, and backend services show up as separate traces. What do you check?
9. The tracing bill doubled after a new release. What do you look at?
10. A product team wants to put the user's email into baggage, "so every service can log it". What do you say?

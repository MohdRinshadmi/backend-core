# Webhooks — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/webhooks.ts`. How many deliveries happen, and how many events have an effect?
2. Why does the receiver answer 200 for a duplicate rather than an error?
3. What would `JSON.stringify(req.body)` do to the signature check?

## B. Build

4. Receive real GitHub webhooks for one of your repositories.
5. Support changing the secret without losing events.
6. Handle events that arrive in the wrong order.
7. Add a "resend" function for customers.

## C. Reason

8. Your endpoint was down for two days, longer than the sender retries. How do you recover?
9. A customer registers `http://169.254.169.254/latest/meta-data/`. What happens without protection?
10. One customer's endpoint takes 30 seconds to answer. How does this affect others?

# API Keys and Service Authentication — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose

1. Which method for: a weather API for hobby developers; GitHub Actions deploying to AWS; payment webhooks; services in one Kubernetes cluster?
2. Why does GitHub find leaked Stripe keys automatically, but not your random hexadecimal string?
3. Why not use the same API key for staging and production?

## B. Build

4. Run the script. Then change one letter of the path after signing. What happens?
5. Add nonces, so that a captured request cannot be replayed even within five minutes.
6. Record `lastUsedAt` without a database write on every request.
7. Add scopes to keys and check them.

## C. Reason

8. A secret was removed from the latest commit. Is it safe?
9. Signature checks fail for 1% of requests, all with non-English text. Why?
10. All internal services share one token. Name three problems.

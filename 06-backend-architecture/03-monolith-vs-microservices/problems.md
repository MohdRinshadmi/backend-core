# Monolith vs Microservices — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Cut a monolith
Take an open-source monolith (GitLab, Discourse, Saleor). Draw its modules from folders and tables. Choose one to split off, and list every call and every join that crosses the border.

## 2. Real boundary check
Extend the script to read real files from a folder, including `import type`, dynamic `import()` and re-exports. Run it in CI.

## 3. Strangler in miniature
Put a proxy in front of an old server. Send 10% of requests for one route to a new one, compare both answers in the background, and log differences.

**Hint:** never send requests that change something to both.

## 4. The price list
Estimate the yearly cost of a split for a team of eight: pipelines, on-call, infrastructure, slower changes across borders. At what point would it pay off?

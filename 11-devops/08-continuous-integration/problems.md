# Continuous Integration — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Under five minutes
Take a real project with a slow pipeline. Record the duration of each step, draw the graph, and get it under five minutes. Keep a log of what each change saved.

## 2. A flaky test dashboard
Collect JUnit reports from every CI run for a month. Build a table of tests by failure rate and retry rate. Which ten tests cost the most developer time?

**Hint:** failures on runs that later passed with no code change are flakes.

## 3. A merge queue
Simulate 20 pull requests per day, each green on its own, where 5% conflict semantically with another. Compare merging directly and through a queue that tests each PR on top of the previous ones.

## 4. Lock down the pipeline
Audit a repository's workflows: pinned actions, permissions, secret usage, fork behaviour, OIDC. Write the policy that every new workflow must follow.

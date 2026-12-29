# Feature Flags — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Automatic rollback
Connect part 5 to metrics: the flag ramps 1% → 5% → 25% every 10 minutes and turns itself off when the error rate of the flagged path exceeds the baseline by 3 standard deviations with at least 200 requests.

**Hint:** reuse the canary analysis idea from Module 11, Topic 09.

## 2. Mutually exclusive experiments
Design "layers" so a user is in at most one experiment of a layer, while experiments in different layers stay independent.

## 3. Find dead flags
Scan a codebase for flag keys, compare with the flag service's list, and report flags in code but not in the service, flags at 100% for over 30 days, and flags never evaluated.

## 4. Flags in tests
Make a test helper that runs a test once with a flag on and once off, and fails if either fails.

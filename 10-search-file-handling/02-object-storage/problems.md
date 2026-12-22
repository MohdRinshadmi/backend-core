# Object Storage — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Two worlds in agreement
Kill the process at each point between row, file and `ready`, as in Module 06, Topic 08. Show that the clean-up always restores a correct state, without ever deleting a finished file.

## 2. Moving house
10 TB have to move to another provider, without downtime. Plan: write to both, copy, compare, read from the new one, switch off the old one.

## 3. Your own garbage collection
Content-addressed storage with reference counting by SQL. How do you prevent a file from being deleted at the very moment somebody uploads the same content?

**Hint:** a waiting period, and the deletion looks again under a lock.

## 4. What does it cost?
Calculate for an app with 2 TB of pictures and 20 TB of traffic per month: S3 alone, S3 with CDN, and a provider without charges for traffic.

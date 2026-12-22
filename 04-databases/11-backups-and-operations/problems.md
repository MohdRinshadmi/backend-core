# Backups and Daily Operations — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Runbook
Write the restore steps for a database of yours so that a colleague could follow them at 3 a.m. Then have someone try, and note each question they ask.

## 2. Automated restore test
Build a scheduled job that restores the newest backup, checks it and publishes the duration. Break the backup on purpose: does the alarm go off?

## 3. Incremental backups
Back up a file in blocks, storing only blocks that changed, identified by their hash. Restore any of the last ten versions.

**Hint:** a backup is then just a list of block hashes. Think about which blocks may be deleted.

## 4. Operations dashboard
Choose eight numbers for a database. For each: why, its limit, and what the person on call should do first.

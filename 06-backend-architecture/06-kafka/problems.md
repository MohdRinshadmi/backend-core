# Kafka and Event Logs — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Log on disk
Extend the script: each partition is a file, plus an index from offset to file position. Restart the process and go on reading at the right place.

**Hint:** write length and checksum before each message, so that a half-written one is noticed.

## 2. Rebalance strategies
Compare "by turns" with "sticky", which moves as few partitions as possible. Count the moves when consumers come and go.

## 3. Real Kafka
Start Kafka or Redpanda with Docker. Write a producer and two groups. Kill a consumer in the middle of processing, and count repeats.

## 4. Windowed counting
Count orders per minute from a stream in which some events arrive two minutes late. Decide how long you wait, and what happens to later ones.

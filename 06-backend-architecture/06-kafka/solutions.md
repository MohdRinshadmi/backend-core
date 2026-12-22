# Kafka and Event Logs — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Reading deletes nothing. Every group has its own offsets.

**2.** It gets no partition and waits in reserve.

**3.** 13, better 20–24, for growth and for catching up after a failure.

## B. Build

**4.** The messages of that batch are missing, where they came twice before. This is at most once.

**5.** Store partition and offset (or the event ID) in the same transaction as the balance. Skip what is already there.

**6.** Stop the consumers, set the offsets, start again. The handler must be able to overwrite its earlier results.

**7.** A few attempts with pauses, then write it to `orders.dlq` with error text, topic, partition and offset, and continue with the next.

## C. Reason

**8.** Many keys move to another partition. Old and new messages of one key may be processed at the same time. Let the consumers catch up first, or use a new topic.

**9.** Only if the delay at noon is too long for users. If so, add consumers up to the number of partitions, or make processing faster.

**10.** Read a compacted topic `customers` from the beginning, and then simply go on reading for changes.

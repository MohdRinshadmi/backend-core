# Priorities and Fairness — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Only two of its jobs run at once: 1,000 / 2 = 500 s. Two workers have hardly anything to do all that time.

**2.** Nine levels separate them, and a level is worth a minute. The newly arrived ones have rank 1. After 540 s, the old job has 10 − 9 = 1 as well, and wins because it came first.

**3.** First come first served: about 125 s waiting. In turn: still none, big one done after about 128 s. Limit 2: still 500 s for the big one, and now six workers are idle.

## B. Build

**4.** Apply the limit only if `waiting.some((j) => j.tenant !== other)`. Then the big one uses everything at night, and nobody suffers during the day. Already running jobs still have to finish.

**5.** Add up `takes` per customer, and choose the one with the smallest sum. New customers start with the current minimum, or they would have the right to all workers for hours.

**6.** `served` grows by 1/weight per turn, and the smallest value goes next. That is weighted fair queueing.

**7.** Look for a video first, then for a mail. But mails that run there hold up a video for at most one second, so it does no harm.

## C. Reason

**8.** Ask how long the job may wait, and what happens if it takes longer. The answer decides the queue. And a limit: the urgent queue only accepts jobs under 5 s.

**9.** The limit per worker becomes 110 in total, and the partner answers 429. The counter has to be shared.

**10.** Waiting time per customer and per queue as p99 and maximum, plus the list of the oldest ready jobs. Averages hide single customers.

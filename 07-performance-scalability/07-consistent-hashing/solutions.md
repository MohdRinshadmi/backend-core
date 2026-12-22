# Consistent Hashing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** With one point they differ by a multiple. With 200 each of the five servers has between about 17% and 23%, close to the ideal 20%. Rendezvous hashing is more even still.

**2.** About 952,000 and about 48,000.

**3.** Both are placed on the same circle. Otherwise all the keys would be in one section.

## B. Build

**4.** Number of points = 150 × weight.

**5.** From the key's point, go clockwise and collect servers that are not yet in the list, until there are `n`, or all.

**6.** See the cheatsheet. At 5 equally good and simpler. At 500, the ring is far quicker.

**7.** Count the open requests per server. If the responsible one is above `1.25 × average`, go on clockwise to the next one that has room.

## C. Reason

**8.** Half of the keys are missing at once. Beforehand, change to consistent hashing, or fill the new servers in parallel for a while, or look in the old place as well if something is missing.

**9.** No, it is one key. Cache it in the process for a second, or keep several copies and read one at random.

**10.** The rooms of this server move, and their users reconnect. The other 90% notice nothing.

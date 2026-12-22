# Dangerous Input — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** In theory by a factor of 8, since each letter doubles the number of possibilities. Measured values vary around it.

**2.** It compares only the beginning of the text. `…/uploads-private/…` begins with `…/uploads`.

**3.** It is not on the object but on `Object.prototype`. Every object looks there when it does not have the field itself.

## B. Build

**4.** Count bytes while reading and stop at the limit, read the magic bytes, save under `randomUUID()`, outside the folder of the web server. Keep the original name only in the database.

**5.** Refuse the three keys in every part of the path, and only go into properties of the object's own, with `Object.hasOwn`.

**6.** Measure with a text that *almost* fits and does not match at the end. This is the worst case. A matching text is always fast.

**7.** Check each entry with `inside`, count the bytes actually unpacked, at most 1,000 entries, and refuse links. Unpack into an empty temporary folder.

## C. Reason

**8.** No. One single request is enough to occupy the event loop for minutes.

**9.** With RE2, plus limits on length and number. Alternatively in a worker with a time limit that is then terminated. Or offer simple wildcards, which is often all that is needed.

**10.** Rough limits on size in the proxy, form and type in the controller, and rules on content in the domain. Each has a different task, so this is not duplication.

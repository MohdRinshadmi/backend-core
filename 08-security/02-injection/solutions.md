# Injection — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `SELECT name, price FROM products WHERE name LIKE '%zzz' UNION SELECT email, hash FROM users --%'`. The search term finds nothing, so only the stolen rows remain.

**2.** There are 36 possible characters. With comparisons such as `substr(...) < 'm'` you halve the range each time, and log2(36) is about 5.2, so 6 questions are enough.

**3.** The apostrophe ends the text, and the rest is invalid SQL. If a harmless name can change the query, an attacker can do so too.

## B. Build

**4.** A fixed list of allowed fields per table. Take only those, build `name = $1, price = $2` from your own names, and send the values as parameters. If nothing is left over, answer 400.

**5.** Collect conditions: ``if (max !== undefined) { params.push(max); where.push(`price <= $${params.length}`); }``. Only the number of the placeholder is inserted.

**6.** `const sql = (s, ...v) => ({ text: s.reduce((a, p, i) => a + "$" + i + p), values: v })`. The values never touch the text.

**7.** Do not use the user's name at all. Save under a random name, and call `execFile` with a list of arguments, a time limit and a memory limit.

## C. Reason

**8.** Mostly, for the normal methods. Not for `raw()`, for sorting by a field from the request, or for operators in JSON filters.

**9.** You have to remember it each time, and choose the right variant for the context. With parameters there is nothing to forget.

**10.** Fix or switch off the route at once. Look in the logs for who used it and since when. Change all secrets that the database contained. Inform those affected and the authority if personal data is concerned. Then search for the same pattern in the whole code.

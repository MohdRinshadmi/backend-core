# Relevance and Semantic Search — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The search by words puts "Shoe rack for warm rooms" first, as it contains both words. RRF believes both lists equally, so the rack stays at the top.

**2.** DCG = 1/1 + 7/1.585 + 0 = 5.416. Best order 3, 1, 0: 7 + 1/1.585 = 7.631. So 0.71.

**3.** Each text becomes a vector, and some vector is always the nearest. One needs a minimum similarity, or the search by words as a check.

## B. Build

**4.** `points += weight / (60 + place)`. With three queries you will find perfect weights, but they only fit these three. Tune on one half, and check on the other.

**5.** Multiply by something small, such as 1.0 or 1.2, instead of adding points. Or use it only as a second key with almost equal points.

**6.** For example `@huggingface/transformers` with a small multilingual model, locally. Expect different numbers, but the same weakness for X200.

**7.** Take in turn the best hit not yet used from A and from B, remember the origin, and draw lots for who begins. After many queries, compare the clicks.

## C. Reason

**8.** The judges are not the buyers: price, availability, pictures. Or the judged queries are not those with turnover. Or the new one is slower.

**9.** Ask why. If the reason applies to many, improve a general signal. If it is a campaign: a fixed place for this query, with an expiry date and visible in the admin area, not in the formula.

**10.** Sort by frequency and look at the 50 most frequent: typing errors, synonyms, products you do not have (an interesting message for purchasing), errors in the analysis. One remedy per group, then measure again.

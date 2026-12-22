# GraphQL — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Try it

**1.** `{ viewer { name repositories(first: 5, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes { name stargazerCount } } } }`

**2.** At least two: the user and the repositories. With details per repository, more.

**3.** The list is never null and contains no nulls. It may be empty.

## B. Build

**4.** One query for the orders plus 50 for products, against one for the orders plus one for all products.

**5.** Products are attached to the wrong orders. SQL does not return rows in the order of the `IN` list.

**6.** Split the collected keys into chunks and call the batch function for each. Databases limit parameters, and giant lists plan badly.

**7.** Walk the parsed query and count nested selection sets. Follow fragments too, or they can be used to hide depth.

## C. Reason

**8.** 100 × 100 × 100 = 1,000,000, from a query of a few dozen characters.

**9.** GraphQL usually answers 200 even with errors. Measure errors from the response body, by operation name.

**10.** Through another path, such as `post { author { email } }`. Put the check where users are loaded, not on one query.

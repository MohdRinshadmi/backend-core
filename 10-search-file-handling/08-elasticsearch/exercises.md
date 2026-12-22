# Elasticsearch — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/mini-es.ts`. Why does `text` with `match` find "Balance Bikes" for "New Balance"?
2. Why does page 1,000 cost 1,000 times as much as page 1?
3. Why is "Running shirt" a hit for "running shoes"?

## B. Build

4. Add `"operator": "and"` to `match` in the script.
5. Add replicas: a search asks either the shard or its copy. What does that change in speed and safety?
6. Build `post_filter`, so that facets keep showing the other brands.
7. Start Elasticsearch in Docker, create the mapping from the lesson, and run the query.

## C. Reason

8. After three months the mapping has 4,000 fields, and the cluster becomes slow. What has happened?
9. A tenant sees hits of another one. The filter comes from the browser. What is wrong?
10. 40 GB of products, 3 nodes. How many shards and replicas do you choose, and why?

# Elasticsearch — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `match` breaks the query into "new" and "balance", and one of them is enough. "Balance Bikes" contains the second.

**2.** Every shard must deliver 10,000 instead of 10 hits, as it does not know how good those of the others are.

**3.** `match` is an "or". The shirt contains "running", but has fewer points than the shoes.

## B. Build

**4.** Only keep documents that occur in the list of each word: intersect instead of adding up.

**5.** Twice as many searches per second, since each asks only one copy. If a node fails, its copy takes over. Every write happens twice.

**6.** Calculate the facets with `query` alone, and then apply the additional filter only to the hits.

**7.** `docker run -p 9200:9200 -e discovery.type=single-node -e xpack.security.enabled=false docker.elastic.co/elasticsearch/elasticsearch:9.x.x`, only locally. Then `PUT`, `_bulk`, `_search`.

## C. Reason

**8.** Dynamic mapping turned each new key into a field, for example from free attributes. Use `dynamic: strict`, and `flattened` for free attributes, and build a new index.

**9.** The tenant must come from the session and be added on the server. Whatever comes from the browser may be changed by anybody.

**10.** One or two primary shards with 20–40 GB each, one replica. So every node has something, one may fail, and a search asks few shards. More only as the amount grows.

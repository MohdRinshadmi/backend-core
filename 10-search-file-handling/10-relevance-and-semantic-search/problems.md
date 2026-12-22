# Relevance and Semantic Search — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Your own judgment list
50 queries for a data set you know, such as films. Judge the hits with a small tool, without seeing from which method they come. Compare three rankings.

## 2. HNSW by hand
Write a simple version with one layer: every vector knows 16 neighbours, and the search goes greedily to the nearest. Measure recall and comparisons against the IVF version in the script.

## 3. Search over your notes
Sections, embeddings with a local model, hybrid search, and a page that shows for each hit *why* it was found.

## 4. The last exercise of the module
A marketplace in small: pictures uploaded directly with a check and variants in a job, products in Postgres, search with facets and tolerance for typing errors, the index kept up to date by an outbox, rebuild by command, CSV export as a stream, and a judgment list with nDCG in the pipeline. Then kill processes at random, and prove that no picture and no product gets lost.

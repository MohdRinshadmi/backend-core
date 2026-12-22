# Search in Your Database — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
The best index is the one that is changed in the same COMMIT.

## Postgres
generated `tsvector` column + GIN · `websearch_to_tsquery` · `setweight` A–D · `ts_rank_cd` · `pg_trgm` · `unaccent`

## SQLite
`fts5(… content='table')` + 3 triggers · `MATCH` · `bm25(t, 10, 1)`: **smaller is better** · `snippet`

## What trips people up
- `to_tsvector(body)` without a language depends on a setting, and cannot be used in an index or a generated column.
- `english` does not know "café" = "cafe". `unaccent` is needed in a configuration of your own.
- A hit by trigram similarity depends on the threshold: `pg_trgm.similarity_threshold` is 0.3.
- For comparing a word with a long text, `word_similarity` is right, not `similarity`.
- FTS5 with `content=` and a forgotten trigger returns wrong rows without any error. Check with `INSERT INTO t(t) VALUES('integrity-check')`.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)

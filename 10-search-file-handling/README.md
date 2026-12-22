# Module 10 — Search and File Handling

Two things that nearly every product needs, and that a database alone does not do well: large files, and finding something in a lot of text. In both, the simple solution works in the test and fails in real life: the file is 2 GB large, the user sits in a train, and the search for "cafe" does not find "café".

**Before you start:** Module 01, Topics 08 and 09 (content and MIME types), Module 04, Topics 03 and 04 (indexes), Module 07, Topic 04 (streams), Module 08, Topic 09 (dangerous input), and Module 09 (jobs). They are assumed here.

**By the end you can:** accept files of any size without your server noticing, continue broken uploads and downloads, process pictures from strangers safely, build a search in your database or with Elasticsearch, keep the index correct in spite of crashes, and prove with numbers that a search has got better.

Topics 01 to 05 are about files, and 06 to 10 about search. You can start with either half.

The scripts need neither S3 nor Elasticsearch nor any library. They rebuild the essential parts in small, with real HTTP, real PNG files and a real full-text index (SQLite FTS5).

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Uploads](01-uploads/) | yes |
| 02 | [Object Storage](02-object-storage/) | yes |
| 03 | [Direct and Resumable Uploads](03-direct-and-resumable-uploads/) | yes |
| 04 | [Downloads](04-downloads/) | yes |
| 05 | [Image Processing](05-image-processing/) | yes |
| 06 | [How Search Works](06-how-search-works/) | yes |
| 07 | [Search in Your Database](07-database-search/) | yes |
| 08 | [Elasticsearch](08-elasticsearch/) | yes |
| 09 | [Keeping the Index in Sync](09-keeping-the-index-in-sync/) | yes |
| 10 | [Relevance and Semantic Search](10-relevance-and-semantic-search/) | yes |

← [Course index](../README.md)

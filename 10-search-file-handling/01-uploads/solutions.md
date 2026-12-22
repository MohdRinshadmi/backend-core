# Uploads — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** First all portions are in memory, and then `Buffer.concat` creates a second, joined copy.

**2.** The network decides where portions end. The error appears only if the cut goes exactly through a boundary, so in normal tests almost never.

**3.** They stay behind, as no code runs any more. A regular job removes them.

## B. Build

**4.** Count per part and in total, and throw on whichever is exceeded first. Then delete the files of this request that are already finished.

**5.** Keep the first 12 or so bytes until there are enough, decide, and then pass them on. Throwing in the generator ends the `pipeline`, and the clean-up runs.

**6.** Only delete files whose last change was more than a day ago, otherwise it destroys uploads in progress.

**7.** With `XMLHttpRequest` and `upload.onprogress`. `fetch` offers no simple progress for uploads.

## C. Reason

**8.** A proxy in front, usually nginx with `client_max_body_size 1m`. It answers itself.

**9.** Acceptable. Small, few, and the same transaction is a real advantage. Keep an eye on backups, and do not read the column in list queries.

**10.** The file lies on the disk of the server that received it. Move files to a shared object storage. Sticky sessions would only hide it.

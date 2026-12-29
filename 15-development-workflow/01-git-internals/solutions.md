# Git Internals — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Its content is the same, so `blob 7\0# Demo\n` hashes to the same ID. Both trees reference it.

**2.** The commit text includes `parent <id>`, and the parent's ID changed. Different bytes, different hash.

**3.** Every snapshot references the same blob. Only the small counter file gets new blobs.

## B. Build

**4.** Content: `object <commit id>\ntype commit\ntag v1.0\ntagger Ada <ada@example.com> 1700000000 +0000\n\nRelease 1.0\n`, written as type `tag`, then `refs/tags/v1.0` containing the tag object's ID.

**5.** `inflateSync(readFileSync(path))`, find the first `\0`, the header is `type size`, the rest is content. Trees are binary: parse `mode name\0` followed by 20 raw bytes.

**6.** An entry with mode `40000` (Git writes it without the leading zero) and the subtree's ID. Git sorts entries as if directory names ended in `/`.

**7.** Two `parent` lines in the commit. `git log --graph --oneline` shows the merge.

## C. Reason

**8.** No. The blob is still referenced by the earlier commit and every clone downloads it. Remove it from history (git filter-repo), force-push, and have everyone re-clone; and the server may keep it until it is garbage-collected.

**9.** IDs are hashes of content, including author, time and parents, so different commits have different IDs with overwhelming probability. No central counter is needed.

**10.** Still in the object database, reachable through `git reflog` (HEAD's entries). Create a branch on them. Unreachable reflog entries expire after 30 days by default, then `gc` may delete them.

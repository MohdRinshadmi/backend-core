# Direct and Resumable Uploads — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Permission before, check afterwards, the file itself past you.

## States
pending → (uploaded) → checked → ready · rejected · expired

## Limits for S3 multipart
part 5 MiB–5 GiB, the last may be smaller · 10,000 parts · single PUT up to 5 GB

## tus in four lines
POST: length → place · PATCH: offset + bytes · HEAD: how far? · wrong offset: 409

## What trips people up
- SDK v3: checksum of the empty body in the presigned PUT, and `ContentType` is not signed.
- The bucket's CORS: `AllowedMethods: PUT`, and `ExposeHeaders: ETag` for multipart.
- The ETag of a multipart object is not the MD5 of the file.
- Events from the storage can arrive twice and in any order. The check must be repeatable.
- A check followed by a move: the user could replace the file in between, as long as their URL is valid. Check the copy, or compare the ETag.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)

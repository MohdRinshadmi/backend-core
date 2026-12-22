# Direct and Resumable Uploads — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a direct upload?
2. What is a multipart upload?
3. Why does one need resumable uploads?

## Intermediate

4. Describe the sequence of a direct upload.
5. How do you limit the size in a direct upload?
6. How do you check the content, if your server never sees it?

## Advanced

7. How do you choose the size of the parts?
8. What do you do about uploads that are never completed?
9. Presigned URL, POST policy, tus: when do you use which?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The browser sends the file directly to the object storage, with permission from my server.

**2.** A file is sent in numbered parts, in any order, and put together at the end.

**3.** Large files take a long time, and connections break. Without continuing, large files practically never arrive.

**4.** Request permission, row `pending`, sign, upload, report, check, `ready`, processing in a job.

**5.** With a POST policy and a size range, or a signed `Content-Length`. In any case check with HEAD afterwards and delete.

**6.** In a separate prefix: size by HEAD, type by the first bytes, then decode or re-encode in a job. Only afterwards is it delivered.

**7.** Small enough that repeating costs little, large enough for at most 10,000 parts. Often 10–100 MB.

**8.** A lifecycle rule for unfinished parts, a job for old `pending` rows, and events from the storage for those that only forgot to report.

**9.** PUT for single files of medium size. POST policy if the size has to be enforced. tus or multipart for large files and mobile connections.

</details>

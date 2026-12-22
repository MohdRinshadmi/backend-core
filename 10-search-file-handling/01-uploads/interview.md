# Uploads — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. How does a browser send a file in a form?
2. Why does one need streams for uploads?
3. How do you limit the size?

## Intermediate

4. How do you find out the real type of a file?
5. Under which name do you store an upload?
6. What happens if the connection breaks in the middle?

## Advanced

7. Why do files usually not belong in the database?
8. How do you deal with uploads that need long processing?
9. How would you design uploads for a million users?

---

## Answer sketches

<details><summary>Show</summary>

**1.** As `multipart/form-data`: one part per field, separated by a boundary, the file with name and type as raw bytes.

**2.** So that memory stays constant and does not depend on the size of the file and the number of users.

**3.** At the proxy, by `Content-Length`, and by counting while reading. Plus quotas per user.

**4.** By its first bytes, and more reliably by really decoding it. Name and `Content-Type` are claims of the sender.

**5.** Under a random ID. The original name goes to the database for display.

**6.** The stream reports an error, and the temporary file is deleted. With large files, resumable uploads are worth it.

**7.** They enlarge backups and replication, and occupy connections during long transfers. Exception: small ones that need the transaction.

**8.** Store, answer with a status such as 202, process in a job, and show the state.

**9.** Directly from the browser to the object storage with presigned URLs. The server only gives permission, checks afterwards and starts jobs.

</details>

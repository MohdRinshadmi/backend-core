# Direct and Resumable Uploads — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Otherwise a gap or a double piece would arise, and nobody would notice until the file is opened.

**2.** At each break everything is lost, and an attempt of 1 GB survives only with a probability of e^-2, about 14%. On average, that is many attempts. Calculated: 500 × (e² − 1) ≈ 3,195 MB.

**3.** The answer may be lost, and then the browser asks again. The same question has to give the same answer.

## B. Build

**4.** Three workers take numbers from a shared list. After an error the number goes back to the list, with a pause and an upper limit.

**5.** Compare with the header (`Upload-Checksum` in tus). If it does not fit, discard this piece and leave the offset unchanged.

**6.** Check the owner and the state `pending`, then sign `UploadPartCommand` with `PartNumber`. Limit the number by the announced size.

**7.** The offset is the size of the file on the disk (`fstat`). Length and owner go into a small file or the database next to it.

## C. Reason

**8.** Storage and perhaps traffic until the check deletes it. Use a POST policy with `content-length-range`, or sign `ContentLength`. Limit the number of open uploads, and check quickly.

**9.** The CORS rule of the bucket. curl does not ask for permission, the browser does, with a preflight.

**10.** Before, if others can see the file. Until then, show the uploader "is being checked". It must not be delivered to others.

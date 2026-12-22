# Downloads — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Parts of about 3, 3 and 2 MB. The last one ends normally.

**2.** 416 and `bytes */100`. The last byte is number 99.

**3.** It is a number and not a text. Only text from users is dangerous. An apostrophe would turn the number into text, with which nobody can calculate.

## B. Build

**4.** After the file has been replaced, the first 3 MB come from the old and the rest from the new version. The length is right, the comparison fails.

**5.** Each part has its own headers and a boundary, as in multipart uploads. Limit the number, as hundreds of overlapping ranges are an attack.

**6.** `HEAD` for size and ETag, four ranges with `If-Match`, write each to its position with `fs.write(fd, buf, 0, len, position)`. On 412 start again.

**7.** `archiver("zip", { store: true })`, append a stream from the storage for each invoice, one after another, and `pipeline(archive, res)`. On an error `res.destroy()`.

## C. Reason

**8.** Whether the server answers `Range: bytes=0-1` with 206. Safari asks for this first, and gives up otherwise.

**9.** Check rights, then redirect with a presigned URL or hand over to nginx. The bytes no longer pass through the application.

**10.** At a timeout in between: load balancer or proxy, often 60 s by default, if no bytes flow. Perhaps the first query has become slower. In the long run: a job with a link.

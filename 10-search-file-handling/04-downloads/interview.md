# Downloads — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a range request?
2. What does `Content-Disposition` do?
3. Why should you not read a file into memory to send it?

## Intermediate

4. How does resuming a download work correctly?
5. How do you deliver private files?
6. What is dangerous about displaying files from users?

## Advanced

7. How do you create a large export?
8. What happens on an error after half of the body, and what can you do?
9. How would you deliver videos to a million users?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The client asks for only part of a resource with `Range`, and the server answers 206 and `Content-Range`.

**2.** It says whether the browser should display or download, and under which name.

**3.** Memory grows with size and number of users. A stream keeps it constant.

**4.** `Range` from the missing byte together with `If-Range` and the ETag. If the file has changed, the whole file comes with 200.

**5.** Check the rights, then a short-lived signed URL of storage or CDN, or `X-Accel-Redirect`. Never only an unguessable address.

**6.** HTML and SVG can run scripts on your domain. So a separate domain, the detected type, `nosniff` and `attachment`.

**7.** A cursor and a stream with backpressure, or above a certain size a job that stores the file and sends a link.

**8.** The status is already out. Break off the connection, so that the client notices. Checksums or a last line with the number of rows help in addition.

**9.** Cut into segments in several qualities (HLS or DASH), through a CDN, with signed cookies. The client chooses the quality by its line.

</details>

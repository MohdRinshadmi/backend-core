# Image Processing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why does one create several sizes of a picture?
2. What is EXIF?
3. When JPEG, when PNG, when WebP?

## Intermediate

4. What is a decompression bomb?
5. Why does image processing belong in a worker?
6. On upload or on demand: when do you create variants?

## Advanced

7. How do you keep the variants cacheable?
8. How do you secure a service that processes pictures from strangers?
9. How would you build the pictures of a marketplace with 50 million articles?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Each device loads only as many pixels as it displays. That saves most of the transfer.

**2.** Metadata in the file: camera, time, orientation, often the GPS position.

**3.** JPEG for photos with the greatest compatibility, PNG for drawings and transparency, WebP as a smaller replacement for both.

**4.** A small compressed file that becomes enormous when unpacked and uses up the memory.

**5.** It is heavy on CPU and memory. In the web server it would hold up all other requests, and a crash would affect everybody.

**6.** Frequent sizes on upload in a job, rare ones on demand with a fixed list. Keep the original in any case.

**7.** A name from hash and settings, new version = new name, then `immutable` and a CDN.

**8.** Limits for bytes and pixels, types from a list, current library, separate process without network, limited memory and time, and only deliver re-encoded files.

**9.** Direct upload, check and re-encoding in workers, originals in cheap storage, the most common sizes in advance, the rest on demand behind a CDN, and cleaning up variants nobody requests.

</details>

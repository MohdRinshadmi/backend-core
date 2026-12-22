# MIME Types — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a MIME type?
2. Who maintains the list?
3. What is `application/octet-stream`?

## Intermediate

4. How do you check that an upload is really an image?
5. What is MIME sniffing?
6. What does a `+xml` or `+json` suffix do?

## Advanced

7. Why do large sites serve user content from another domain?
8. Why is a signature check not enough?
9. Pros and cons of versioning an API by media type?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A standard label for a data format, such as `image/png`.

**2.** IANA.

**3.** Arbitrary binary data. Browsers download it rather than display it.

**4.** Check the signature, then decode and re-encode it. Never rely on the extension or declared type.

**5.** The browser guessing the type from the content. `nosniff` turns it off.

**6.** It names the base syntax, so generic parsers can process the content.

**7.** If a malicious file does run, it runs on an origin with no cookies and no access to the main site.

**8.** Polyglot files pass it, and a valid image can still exploit a bug in a decoder or expand enormously. Re-encode in a sandbox with limits.

**9.** URLs stay stable and each resource can evolve alone, but it is harder to discover, test in a browser and cache.

</details>

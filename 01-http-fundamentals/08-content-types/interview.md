# Content Types — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is `Content-Type`?
2. Which type do JSON APIs use?
3. When do you need `multipart/form-data`?

## Intermediate

4. How does the receiver find the parts of a multipart body?
5. 400, 415 or 422?
6. Why must a body have a size limit?

## Advanced

7. How would you return ten million rows?
8. How can character encoding create a security bug?
9. JSON or a binary format between services?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The header naming the format of the body.

**2.** `application/json`.

**3.** When a form includes files.

**4.** It looks for the boundary from the header. A final boundary ends with `--`.

**5.** Malformed body; unsupported format; well-formed but invalid values.

**6.** Otherwise one client can exhaust the server's memory.

**7.** Stream NDJSON from a database cursor and respect backpressure, or paginate, or create a file in the background and return a link.

**8.** A check and a later step that decode differently can see different text, so a filter passes something dangerous. Decode once, as UTF-8, at the edge.

**9.** JSON for readability and reach. Protobuf or similar when size, speed and a strict schema matter (Module 03).

</details>

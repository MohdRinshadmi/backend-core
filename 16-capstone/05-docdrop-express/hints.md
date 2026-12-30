# DocDrop — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **The database decides, the storage follows.** Write the row, then the object. Delete the row, then the object. A forgotten object costs a few cents. A row without its object is an error for a user.
- **Two ways in, one way out.** Announcing and finishing are the same functions for parts and for tus. Only the transport differs.

## M1: foundation

- For general traps of Express 5, see the [hints of ParcelTrack](../04-parceltrack-express/hints.md#m1-express-5).
- The body limit of 64 KB is for JSON. `/tus/{upload_id}` has its own limit: the bytes that are still missing.
- For an unknown email, check the password against a fixed Argon2 hash. Then both answers take the same time.

## M2: uploads in parts

- **The host is part of the signature.** You cannot sign with `http://seaweedfs:8333` and then replace the host. This is why you need a client with the public endpoint. Signing sends no request, so this client never needs to reach the storage.
- SeaweedFS needs `forcePathStyle: true`, because the bucket is not a subdomain.
- The AWS SDK adds a checksum of an *empty* body to signed addresses. Turn it off with `requestChecksumCalculation: "WHEN_REQUIRED"`.
- If you give `ContentLength` to `UploadPartCommand`, the SDK signs it by itself. You see it in the address: `X-Amz-SignedHeaders=content-length;host`.
- Signing is only calculation. 100 addresses take some 30 ms.
- `ListParts` returns at most 1,000 parts for each request. Follow the pages.
- After `CompleteMultipartUpload`, the upload ID is gone. If you call it again after a crash, you get `NoSuchUpload`. Ask with `HeadObject` whether the object is there with the right size, and go on.
- The `ETag` of an object in parts is not a hash of the content. Calculate your own SHA-256.
- `sha256` from the client is optional for a reason: `crypto.subtle.digest` in the browser needs the whole file in memory at once.
- SeaweedFS supports the lifecycle rule `AbortIncompleteMultipartUpload`, but it works about once a day. Your own job is the main one.

## M3: tus

- The middleware `cors` answers *every* `OPTIONS` request by itself. Then `OPTIONS /tus` loses its tus headers. Set the tus headers before it, or answer yourself.
- `for await (const chunk of req)` throws `ECONNRESET` when the client disappears. All chunks before it have reached you. Catch the error, store the rest, and send no answer.
- `req` waits by itself while you await the storage. This is backpressure, and it keeps your memory small. Do not start uploads of parts without waiting, or you lose it.
- Node ends every request that takes longer than 5 minutes (`server.requestTimeout`). Set it to `0` and use your own idle limit instead.
- nginx: `proxy_request_buffering off`, `client_max_body_size 0` for `/tus`, and long timeouts.
- A lock in Redis with an end time needs somebody who prolongs it. A lock of a PostgreSQL session disappears with the connection, but occupies one connection for each upload. Both are possible. Write down which one you chose, and why.
- With a lock that has ended, an old request may still write. So change the offset with a condition: `… SET received_bytes = $new WHERE id = $1 AND received_bytes = $old`.
- `tus-js-client` tries again after `409`, `423` and `5xx`. It gives up after every other `4xx`. Choose your codes with this in mind.
- Refuse a body that is too long by its `Content-Length`, before you read it. Count while reading as well, because not every request has this header.

## M4: quotas

- `UPDATE users SET reserved_bytes = reserved_bytes + $1 WHERE id = $2 AND used_bytes + reserved_bytes + $1 <= quota_bytes`. PostgreSQL locks the row and looks at the newest values, so no other lock is needed.
- `bigint` arrives as a string in most drivers. `"100" + 5` is `"1005"`. Convert it in one place. JavaScript numbers are exact up to 9 petabytes.
- "At most 20" is a check over several rows. The locked row of the user protects it as well.
- An editor starts the upload, and the owner pays. So two people are involved, the 20 belong to one and the bytes to the other. Lock them in the order of their IDs.
- Never call the storage while you hold the row of the *user*. A slow storage would then stop everything that this person does. Holding the row of the *upload* is fine.

## M5: downloads

- Use `pipeline` from `node:stream/promises`. `source.pipe(res)` leaves the source open when the client goes away.
- If the client breaks off, `pipeline` throws `ERR_STREAM_PREMATURE_CLOSE`. This is normal. Do not log it as an error.
- If the storage fails after the headers, call `res.destroy()`. A clean end would look like a complete file.
- `bytes=-0` cannot be satisfied (`416`). `bytes=5-2` is not valid, so ignore it (`200`).
- `If-Range` needs a strong comparison. `W/"…"` never matches.
- The package `content-disposition` has no default export any more. It has `create`. Slashes are already gone, because your name function replaced them.
- nginx writes the address of each request into its log. For the download origin, use a `log_format` without `$request` and `$request_uri`.
- nginx also writes large answers into temporary files if the client is slow. `proxy_buffering off` leaves the backpressure to you.

## M6: sharing

- `WITH RECURSIVE` can climb: start with the folder, join `folders.parent_id`, and join `grants` at the end. `max` of a role works if you store roles as numbers or compare with `CASE`.
- Add a limit of levels to the recursion. If there is ever a circle in the data, a query without a limit never ends.
- Moving a branch: its deepest folder counts, not only the one that you move.
- For the token, sign `purpose`, `ID` and `end`, with a separator that cannot appear in them. Compare with `timingSafeEqual`, and check the length first.
- Put a number for the key into the token. Then you can change the key while old links still work.
- `UPDATE share_links SET uses = uses + 1 WHERE id = $1 AND revoked_at IS NULL AND expires_at > now() AND (max_uses IS NULL OR uses < max_uses)`. If it changes no row, read the row to find the reason.
- `303` tells the browser to continue with `GET`. After `307` it would send `POST` again.
- A strict `form-action 'self'` can block the redirect to the download origin, because Chrome checks it for the redirect, too. Add the download origin.
- A `<style>` block needs a hash or a nonce in the `Content-Security-Policy`.

## M7: files from strangers

- `file-type` knows formats by a few bytes. A text that starts with "BMW is a car brand" is a bitmap picture for it, and `<?xml` is `application/xml`. So accept only the types that you want, and look at the text in all other cases.
- Text means: the beginning is valid UTF-8 and has no control characters except tab and line breaks. The last character may be cut in half. `TextDecoder` with `fatal: true` and `stream: true` helps.
- `sharp` accepts up to 268 megapixels by default. Set `limitInputPixels`. `metadata()` reads only the header.
- `sharp` works in its own threads already. The hash, the archive and the time limit are the reasons for your pool. Memory of `sharp` is not JavaScript memory, so only the limit of the container stops it.
- Measure before you believe: SHA-256 of 64 KiB takes under 0.1 ms, and of 64 MiB in one call some 40 ms. In small pieces, one file does not block the event loop. Many files at once can.
- `yauzl` finds two attacks by itself: "too many bytes in the stream" for a wrong size, and "invalid relative path" or "absolute path" for bad names. Translate its messages, and add your own counter for the total size.
- The list of an archive is at its end. With `Range` you can read only this part, and refuse many archives without loading them.
- `piscina` starts up to 1.5 times as many threads as there are cores. Set `maxThreads`. With an `AbortSignal` it ends a thread that is busy, and starts a new one.
- A thread cannot use your database connection. Give it the storage key, and get back a plain result.
- BullMQ renews the lock of a job on the event loop. If this is blocked for too long, another worker takes the same job.

## M8: operations

- `server.close()` waits for running requests. A tus request can run for an hour, so end it yourself, through the same code as a break.
- The order for restoring: the database first. Objects that it does not know can be removed later. The other way round, users see files that do not exist.

## Finding a bug

| You see | Look at |
|---------|---------|
| `SignatureDoesNotMatch` | Host, size or `Content-Type` differ from what was signed. A clock that is wrong |
| A `PUT` works with `curl`, but not in the browser | CORS rule of the bucket |
| `EntityTooSmall` when finishing | A part in the middle has less than 5 MiB. The rest was sent as a part |
| SHA-256 wrong after a break | The rest was added twice, or the offset was stored before the bytes |
| Uploads break after exactly 5 minutes | `server.requestTimeout` |
| Memory grows with the size of the file | Something collects: `express.json`, a logger, an array of chunks, parts without `await` |
| `reserved_bytes` stays above zero | Two ways out of `uploading`, and one of them forgot the counter |
| Downloads have the wrong length | A compression middleware, or a `Content-Length` of the whole file with `206` |
| The button on the link page does nothing | `form-action`, see the console of the browser |
| Files stay in `processing` | The job was lost, or a thread hangs without a time limit |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →

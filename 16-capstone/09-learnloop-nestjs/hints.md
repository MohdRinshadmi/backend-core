# LearnLoop — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **The table is the workflow, and the queue is the bell.** If you store "which step is next" only in messages, you can never answer the question "where is video 7?".
- **Every consumer asks the same three questions:** is this message valid? Does this step still need work? Is it free? Only then does it begin.
- **Confirm last.** If you confirm before the work, a crash loses it. If you confirm after it, a crash repeats it. Repeating is the problem that you can solve.

## M1: foundation

- In Nest, the order is: middleware, guards, interceptors, pipes, handler. So the interceptor sees a body that nobody has checked yet. If the handler ends with a `422`, free the key again.
- Reserve the key with `INSERT … ON CONFLICT DO NOTHING`, and give the reservation an end, for example one minute.
- The key belongs to a person. `(user_id, key)` is unique, and not `key` alone.
- For the position of a lesson, `max(position) + 1` gives the same number twice. Lock the row of the course first.
- Count wrong passwords by address of the account *and* by IP. In Redis, `INCR` and `EXPIRE` belong into one script.

## M2: uploads

- The host is part of the signature. An address that was signed for `http://storage:8333` does not work in a browser, and you cannot repair it afterwards. Use a second client with `S3_PUBLIC_ENDPOINT` only for signing.
- New versions of the AWS SDK add checksums to uploads by themselves. In a signed address, this gives a checksum of an empty body, and the storage refuses the real one. Set `requestChecksumCalculation: "WHEN_REQUIRED"`.
- `ListParts` gives at most 1,000 parts per page.
- After `CompleteMultipartUpload`, the upload does not exist any more. So the second try gets `NoSuchUpload`. Then ask with `HeadObject`: if the file is there and has the right size, continue as if nothing had happened.
- `S3` puts the parts in the order of their numbers, and you must send the list in this order, too.
- An upload that is not finished is invisible in the list of files, and still costs money. This is why the lifecycle rule exists.
- The end of an address and the end of an upload are two different things. An upload may live for a day, with many addresses that live for minutes.

## Video in ten lines

1. A file is a **container** (MP4, MKV) with **streams** in it: pictures, sound, subtitles.
2. A stream is packed with a **codec**. Every browser can play H.264 with AAC.
3. **HLS** cuts a video into **segments**, and a **playlist** lists them. The playlists are text files.
4. The **master playlist** lists the sizes. Each size has its own **media playlist**.
5. The player measures the network, and takes the next segment from another size if needed.
6. A segment can begin only with a **keyframe**, a complete picture. All others contain only changes.
7. So put a keyframe every 4 seconds, and in all sizes at the same moments.
8. `ffprobe` reads what a file says about itself. This can be a lie.
9. `ffmpeg` reads the real pictures. This takes time.
10. `scale=-2:360` means: 360 high, and as wide as needed, but an even number. H.264 with this color format cannot do odd numbers.

## M3: the workflow

- Take a step with one statement: `UPDATE video_steps SET status = 'running', worker_id = …, lease_until = …, attempts = attempts + 1 WHERE … AND (status = 'waiting' OR lease_until < now()) RETURNING *`. No row means: not for you.
- Who starts `thumbnails`, if three renditions end at the same moment? Lock the row of the video, save "done", and then look at all six. The last one sees that all are there. Without the lock, nobody may see it, or two do.
- `FOR UPDATE SKIP LOCKED` lets more than one relay work.
- Publisher confirms: with `amqplib`, use a confirm channel and wait for it. Also use the flag `mandatory`, or a message without a queue disappears silently.
- A useful start for one rendition:

  ```bash
  ffmpeg -hide_banner -loglevel error -nostdin -protocol_whitelist file -format_whitelist mov,matroska \
    -i input -map 0:v:0 -map "0:a:0?" -vf scale=-2:360 -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p \
    -force_key_frames "expr:gte(t,n_forced*4)" -sc_threshold 0 -c:a aac -ac 2 \
    -progress pipe:1 -f hls -hls_time 4 -hls_playlist_type vod -hls_segment_filename "%05d.ts" index.m3u8
  ```

- The question mark in `0:a:0?` means "if there is one". Without it, a video without sound is an error.
- `mov,matroska` covers MP4, MOV, MKV and WebM. A name such as `mov` stands for a whole family.
- **A file that was cut off gives exit code 0,** even with `-xerror`. The result is only shorter. Compare the sum of the segments with the length from `probe`, with one second of tolerance.
- `-map_metadata -1` removes the place where the phone was when it recorded.
- Never put the name of a user behind `-i`. A name that begins with a minus is an option. Your own temporary name is always safe.
- Write files into a folder with the video, the step and the attempt in its name. Two workers on one machine must not share it.
- `BANDWIDTH` is the peak: the largest value of size × 8 ÷ seconds over all segments of the rendition.
- For the poster, `-ss` before `-i` jumps quickly. Take a moment at 10% of the length.
- "Newest upload wins": give each video a number when it is created. `publish` updates the lesson only if its own number is larger than the one of the video there.

## M4: failures

- **RabbitMQ gives a message to somebody else if it is not confirmed within 30 minutes.** Set the policy `consumer-timeout` for `video.transcode` to more than your longest rendition. Since version 4.3, only quorum queues have this timeout.
- Waiting between attempts, three ways:
  - RabbitMQ 4.4 can hold back a single message in a quorum queue: header `x-opt-delivery-time`, a whole number, in milliseconds since 1970. Publish the next attempt with it, wait for the confirm, then confirm the old message.
  - RabbitMQ 4.3 has *delayed retry* as a policy. The time grows in equal steps up to a maximum, so it cannot follow a list like `RETRY_DELAYS_MS`.
  - The classic way works everywhere: one queue without consumers for each delay, with a time limit, and the work exchange as its dead-letter exchange.
- Or let the table do it: save `next_attempt_at`, and the relay rings the bell when the time has come. Then a message is never late *in* RabbitMQ, and you can see the waiting time on the board.
- **`nack` and `reject` are not the same any more.** Since 4.3, a message that comes back with `basic.nack` does not count for the delivery limit. With `basic.reject` it does.
- The delivery limit protects you from a message that kills the process. Set it, and send what is over it to `video.dead`. RabbitMQ writes the reason into the header `x-death`.
- Dead letters move "at most once" by default, so one can get lost between the queues. `dead-letter-strategy: at-least-once` repairs this, and needs `overflow: reject-publish`.
- An attempt that ended because *you* stopped the worker is no failure. Do not let ten deployments use up all attempts.
- FFmpeg is a child process. If Node gets SIGTERM, FFmpeg does not. Send it on. If it is still there after some seconds, send SIGKILL.
- In a container, your program is process 1. `npm start` in between swallows the signal. Start `node` directly, or use `init: true`.
- Memory: do not read a video into a `Buffer`. Use streams from the storage to the disk, and back.

## M5: playback

- `secure_link` of nginx is the simple way: MD5 over the end, a prefix of the path, and a secret, with the secret at the end. The official nginx image also contains `njs`, and with it HMAC-SHA-256 is about ten lines. The slim images do not have it.
- Sign the *folder* of the video, and not each file. Then one signature is enough for a playlist with 500 segments. The folder must end with a slash, or `/v/12` also opens `/v/123`.
- `proxy_cache_key $uri` leaves out the signature. The check of the signature must be in the same `location`, and is done for each request, also for hits.
- `secure_link` gives an empty value for a wrong signature and `0` for one that is over. The contract wants `403` for both.
- A signature that contains the end in seconds is the same for everybody who asks in the same second. This is fine. It is about the video, and not about the person.
- `proxy_cache_lock on` lets one request load, and the others wait.
- nginx loads the whole file for a range and keeps it. This is good for segments of 1 MB, and bad for a file of 5 GB. That is one more reason for segments.
- If the origin sends the CORS header, it ends up in the cache with the first origin. Hide it, and let nginx add it with a `map` of allowed origins. Use `always`, or errors have none.
- `add_header` in a `location` removes all those from the level above. This is how `nosniff` gets lost.
- The player asks for playlists only at the beginning if they are `VOD`. So the signature must live longer than the longest video, with some pauses.

## M6: progress

- For each pair, keep one hash in Redis: the ranges as JSON, the position, the last number of each session, and a version. The names of the changed pairs lie in a sorted set, with the time of the first change.
- The script is the only place that changes the hash. Lua in Redis has `cjson`. It turns an empty list into `{}`, and this will cost you twenty minutes.
- Removing after a flush: only if the version is still the one that you wrote. Again a script.
- Reading: merge the ranges from PostgreSQL with those from Redis, with the same pure function.
- Write many rows with one statement: `INSERT … SELECT … FROM unnest($1::uuid[], $2::uuid[], …) ON CONFLICT (user_id, lesson_id) DO UPDATE …`. The same pair twice in one statement is an error.
- PostgreSQL has a type for this: `nummultirange`. `watched + EXCLUDED.watched` merges, and the statement can be repeated as often as you like. This makes the whole question of "written, but not removed" harmless.
- `fillfactor = 80` for a table with only updates, and no index on columns that change. Look up "HOT updates".
- The limit counts pairs (`ZCARD`), and not reports. A person who reports twice does not need more space.
- `appendfsync everysec` means: at most about one second gets lost when the machine dies. Without `appendonly yes`, it can be minutes.
- With `ioredis`, a request waits in a queue while Redis is away. Set `enableOfflineQueue: false` and a `commandTimeout`, or "Redis is down" becomes "everything is slow".
- Set `maxmemory-policy noeviction` for this Redis. A cache may forget things. A buffer may not.

## M7: coupons

- `UPDATE coupons SET redeemed = redeemed + 1 WHERE id = $1 AND active AND redeemed < max_redemptions AND (expires_at IS NULL OR expires_at > now())`. If it changes no row, read the row again to find out why.
- In `READ COMMITTED`, an `UPDATE` that had to wait checks its condition again with the new row. This is why it is right without a lock of your own.
- Insert the enrollment first, and touch the coupon last. The lock on the hot row then lives only from there to the `COMMIT`.
- Two rows that are locked in different orders give a deadlock. Enrolling and cancelling must use the same order.
- A unique index with a condition: `ON enrollments (user_id, course_id) WHERE status = 'active'`.
- Cancelling: `UPDATE … SET status = 'cancelled' WHERE id = $1 AND status = 'active'`. Only the one who changed a row gives the coupon back.
- 200 requests, and ten connections in the pool: 190 wait for a *connection*, and not for the lock. Each of them must be quick, and the time limit of the pool must be long enough.

## M8: operations

- The age of the oldest step that can begin: `min(ready_at)` from the table. RabbitMQ does not tell you the age of a message.
- A gauge that is written by two instances is seen twice. Let only the light worker measure the tables.
- A good number for an autoscaler is "minutes of video that wait ÷ minutes that one worker makes in a minute".
- Never delete files by "is not in the database" at once. An upload that is running right now is not in the database either.

## Finding a bug

| You see | Look at |
|---------|---------|
| `SignatureDoesNotMatch` | The host in the address, or a header that was signed and not sent |
| The browser cannot upload, `curl` can | The CORS rule of the *bucket* |
| `complete` says `NoSuchUpload` | It worked before. Look for the file |
| The video stays at `waiting` | Is the exchange bound? Was the message confirmed, and was it also routed? |
| `thumbnails` never begins | Two renditions ended at the same moment, and nobody saw all three |
| `thumbnails` runs twice | The same, with the opposite mistake |
| The last seconds of a video are missing | Exit code 0, and nobody compared the lengths |
| A long video begins again after 30 minutes | `consumer-timeout` |
| All work is at one worker, and the other one sleeps | `prefetch` |
| `PRECONDITION_FAILED` when a queue is declared | It exists with other arguments. Delete it, or change the policy instead |
| `docker stop` takes 10 seconds, and then kills | The signal did not reach Node |
| Every segment is a `MISS` | The signature is in the key of the cache, or the origin sends `no-store` or a cookie |
| `403` for everybody | The clocks of two containers, or `/` at the end of the folder |
| The player stops when it changes the size | The segments are not cut at the same moments |
| Progress jumps back after five seconds | The flush removed a change that came later |
| `redeemed` is larger than the number of enrollments | An error between the two statements, outside of a transaction |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →

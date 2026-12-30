# GymFlow — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **Ask "what is due?" and not "is it 06:00?".** A question about the state can be asked twice, late, or by three workers. A question about the clock cannot.
- **Three walls around money:** a unique index (one invoice per period), an idempotency key (one payment per attempt), and a state machine (one effect per payment). Each one catches what the one before missed.
- **One order for locks in the whole service:** member or subscription, then invoice, then class. Write it down where everybody sees it.

## M1: sessions and browsers

- For general traps of Express 5, see the [hints of ParcelTrack](../04-parceltrack-express/hints.md#m1-express-5).
- `express-session` with `secure: true` sends **no cookie at all** over plain HTTP. It believes in HTTPS only with `trust proxy` and `X-Forwarded-Proto: https`. If you use it, let nginx set this header, and think about what this means for tests without nginx.
- `express-session` creates new IDs with `req.session.regenerate`. Many tutorials forget it.
- Current browsers accept `Secure` cookies on `http://localhost`. If yours does not, use HTTPS in development, and do not remove the attribute.
- `__Host-` is a rule of the *browser*: `Secure`, `Path=/`, and no `Domain`. A cookie that breaks it is dropped without an error message.
- To remove a cookie, send it again with the same name, path and attributes, and `Max-Age=0`.
- Why hash the ID in Redis? Whoever can read Redis could otherwise use every session.
- For "sign out everywhere", keep a set with the IDs of each user. IDs of ended sessions stay in it, so clean it at every login. Another way is a number in the user's row that is also in the session. Increasing it ends all of them.
- `SameSite=Lax` stops most forged requests, but not those from another subdomain of the same site, and `localhost:5173` is the same *site* as `localhost:8080`. Look up the difference between site and origin.
- A foreign form can send `text/plain` with a body that looks like JSON. So accept only `application/json`, and check CSRF before you read the body.
- The middleware `cors` answers *every* `OPTIONS` request by itself. For an unknown origin it leaves out `Access-Control-Allow-Origin`, but may still send `Access-Control-Allow-Credentials`. This is harmless.
- CORS does not stop a request. It only stops the foreign page from reading the answer. This is why you need the CSRF token as well.
- An `Origin` can be the text `null`. Never put it on a list.
- `helmet` accepts a function for the nonce. Create it in a middleware before `helmet`, with `randomBytes(16)`.
- For an unknown email, check the password against a fixed Argon2 hash. Then both answers take the same time.
- `Intl` accepts `+01:00` as a time zone, and it knows no summer time. `Intl.supportedValuesOf("timeZone")` is no complete list either: it has `Asia/Katmandu`, but not `Asia/Kathmandu`. Try to use the zone, and refuse names that begin with a sign.

## M2: the second factor

- `otpauth` returns the distance in steps (`-1`, `0`, `1`) or `null` from `validate({ token, window: 1 })`. `0` means success, so `if (delta)` is wrong. The library does not remember used codes. Current step plus distance gives you the number to store.
- `UPDATE … SET last_used_step = $1 WHERE user_id = $2 AND last_used_step < $1` tells you with its number of rows who was first.
- The counter goes back to zero after a right code. After a lock is over, begin again with five.
- AES-256-GCM needs a new random IV with 12 bytes for each secret. Use the user ID as additional data, so that nobody can copy a secret from one row to another.
- Recovery codes with 80 random bits can be stored as SHA-256. Ignore case, spaces and hyphens when you compare.
- The state "password right, code missing" is a real session with few rights. Do not invent a second kind of token for it.

## M3: subscriptions

- `31 January + 1 month + 1 month` gives 29 March. `31 January + 2 months` gives 31 March. Store the anchor and a number, and not only the last date.
- A cron expression like `0 6 31 * *` skips every month without a 31st.
- `luxon` and `Temporal` (native, or `temporal-polyfill`) calculate the same dates and instants. Both move a time that does not exist in the night of the change forward by one hour.
- Do not store the offset (`+01:00`), but the name of the zone. The offset next summer is another one, and governments change it.
- The first period begins at the moment of buying and ends at the first renewal, at 06:00. So it is a few hours longer or shorter than a month.
- `fetch` with `AbortSignal.timeout(ms)` ends a request. It does not tell you what happened at the other side.
- The body of a response can hang as well. The signal must cover reading it, too.
- `CREATE UNIQUE INDEX … ON subscriptions (member_id) WHERE status <> 'cancelled'` is the whole protection against double clicks. The PostgreSQL error is `23505`. Check the name of the constraint before you translate it.
- `can_book` for a class next week is another question than `can_book` now. Give your function a time.

## M4: events

- Mount the webhook route *before* any middleware that reads bodies, with `express.raw({ type: () => true })`.
- Compare signatures as bytes with `timingSafeEqual`, and check the length first. `Buffer.from(x, "base64")` never fails. It ignores nonsense.
- The provider may send `payment.failed` and then `payment.succeeded` for the same payment. The contract says that the first decision counts. In real life, money has moved. Count it in a metric, and let a person look at it.
- An event can arrive before you know the payment ID. The `reference` is there from the beginning.
- The third step of buying writes the payment ID in every state, and changes the state only if it is still undecided.
- Repeating a request with the same key needs exactly the same body. If the member changes the card, it is a new attempt with a new key.
- If FakePay does not know a payment ID that you have stored, something is badly wrong. Do not guess. Leave the state, make the pauses longer, and raise an alert.

## M5: billing

- `SELECT … FOR UPDATE SKIP LOCKED LIMIT 100` gives each worker other rows. The lock ends with the transaction, and the payment is after it. So the *state* must show that this row is taken: `current_period_end` is already in the future.
- An index for this query: `(current_period_end) WHERE status = 'active'`. It stays small, although cancelled subscriptions collect over the years.
- Create the invoice with `ON CONFLICT DO NOTHING`. If it exists already, somebody else was faster. This is not an error.
- "One open invoice" and "one undecided attempt" are partial unique indexes as well.
- A crash between `COMMIT` and the call leaves an attempt that was never sent. It looks exactly like one without an answer, and is repaired in the same way: same key, once more.
- The next period begins where the last one ended, and not "now". Otherwise every late worker moves the date a little.
- After three missed periods, the loop runs three times: create, charge, wait for the result, next one. You need no special code for catching up.
- Real periods with the interval `month` go through `calendar.ts`. Periods with `day` are only an addition.
- `setTimeout` accepts at most about 24.8 days. With 30 days, it fires at once. One more reason for the database.
- A `setInterval` starts the next round although the last one is still running. Start the next round when the last one is finished.
- The time of the database (`now()`) is the same for all workers. In tests, you want to pass it as a parameter.
- If you use the scheduler of BullMQ (`upsertJobScheduler`), it needs the time zone for every gym (`tz`), and it does not repeat runs that were missed. It is good for "every minute", and the rest stays in your tables.

## M6: classes and the waitlist

- The heart is `SELECT … FROM classes WHERE id = $1 FOR UPDATE`. Everything about places happens after this line.
- In `READ COMMITTED`, a statement sees what was committed when the *statement* began. So lock first, and count in the next statement. If you do both in one, you count old data.
- `row_number() OVER (ORDER BY …)` calculates positions.
- `now()` is the start of the transaction, and not of the lock. For the order, use an identity column or a counter in the row of the class.
- A membership may end while somebody books. Lock the row of the member in both cases, before the row of the class. Otherwise a booking can survive the end of the membership.
- One member can have bookings in many classes. When the membership ends, lock these classes in the order of their IDs, or two endings block each other.
- "Again gives `204`" means: read the state under the lock. Only a booking that is `booked` or `offered` frees a place.
- Deadlocks can still happen (`40P01`). Repeat the whole transaction, two or three times.

## M7: the door

- Version, member, gym, random ID, end and HMAC as bytes make 114 characters in Base64url, with UUIDs of 16 bytes. A JWT with the same content is about three times as long, and the QR code gets small dots.
- Put a purpose into the signed bytes, for example the text `check-in`. Then the key can never create something for another purpose.
- The last character of a Base64url text can carry unused bits. Two different texts then give the same bytes. Encode again and compare, or make the length a multiple of three bytes.
- `INSERT INTO check_ins … ON CONFLICT (code_id) DO NOTHING` finds the first one.
- For the pause: lock the row of the member, look at the last check-in, then insert.
- `code_id` can be deleted from memory, but not from the table, as long as the code is valid. After this time, the end time protects you.
- The key of a door is not the key of a person. Do not write it into the log when a request is refused.

## M8: feature flags

- `readUInt32BE(0) % 10000` on the hash gives the bucket. For 10,000 users, 25% are not exactly 2,500. About 2,570 are normal.
- Without the name of the flag in the hash, the same people would get every risky feature first.
- Compare whole numbers: `bucket < Math.round(percentage * 100)`.
- Replace the whole map of flags at once (`current = newMap`), and do not change single entries. Then no request sees half of a change.
- If you compare "within 10 s" with `FLAG_REFRESH_SECONDS=5`, there are 5 s left for a slow query. `LISTEN/NOTIFY` is faster, but you still need the regular reading, because notices get lost.
- A flag is code with two ways. Test both, and count how many flags you have.
- Three kinds of flags live differently: `release` for days, `experiment` for weeks, `ops` for ever.
- Do not use flags for rights. "Has paid" is data and not a flag.
- An offer blocks a place: `booked + offered <= capacity`.
- Accepting and expiring can happen at the same moment. Both lock the class, and the second one finds a new state.

## M9: operations

- The age of the oldest due subscription is one SQL query. In Prometheus, an alert on it also needs `absent()`, because a worker that is off reports nothing.
- If every session is in the memory of the process, a restart signs everybody out. The test for this is one line of Compose.
- Sessions in Redis need `maxmemory-policy noeviction` or a Redis of their own. Otherwise a full cache signs people out.

## Finding a bug

| You see | Look at |
|---------|---------|
| No `Set-Cookie` in the answer | `express-session` with `secure`, but without HTTPS |
| The cookie arrives, but the browser does not send it | `__Host-` with a wrong attribute. Look at the list of blocked cookies in the developer tools |
| `403 csrf_failed` directly after the login | The browser still uses the token from before |
| The login works with `curl`, but not from `localhost:5173` | `credentials: "include"`, exact origin, `Access-Control-Allow-Credentials` |
| Codes of the app are never right | Clock of the server, or the secret was decoded as text and not as Base32 |
| A member was charged twice | Compare the two idempotency keys. If they differ, somebody created a second attempt |
| A subscription hangs in `pending` | The event came before the third step and was overwritten, or nobody asks about undecided payments |
| The due date moves by one hour | Somebody added 30 × 24 hours, or stored an offset |
| The due date moves from the 31st to the 28th | The month was added to the last date |
| 21 people in a class with 20 places | Counting and locking in one statement, or a path without the lock |
| Two people with position 1 | Order by a time stamp that is equal |
| A flag differs from request to request | One instance does not refresh. Look at the age of its rules |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →

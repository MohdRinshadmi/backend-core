# DocDrop — Interview Guide

> "Design Dropbox" is a classic. Most candidates draw boxes. You can talk about the byte at offset 8,388,608.

## The project in two minutes

Say it in your own words, with your own numbers:

> "DocDrop stores and shares large files. There are two ways to upload. Either the client sends parts directly to the object storage, with addresses that I sign, or it uses tus through my API and can continue at any byte.
>
> My API never holds a file in memory. One gigabyte runs through it with … MB. When a connection breaks, I keep what has arrived. The next request asks for the offset and goes on, also on another instance.
>
> Space is reserved when an upload is announced, in one conditional `UPDATE`. So 20 parallel uploads can never take more than there is. Each change of status moves the bytes exactly once.
>
> Folders are shared with roles that are inherited. One recursive query finds the highest role. Links are signed, and a mail scanner cannot use up a one-time link, because only `POST` counts.
>
> Every file is hostile until a separate worker has looked at it, in threads that I can stop. Downloads come from their own origin, so an uploaded web page can never act for my users."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Parts directly to the storage | Everything through the API | More steps, CORS and signatures. In return, no load |
| tus in addition | Only parts | Bytes cost bandwidth twice. In return, it continues at any byte and needs only HTTP |
| Asking the storage for the parts | A list from the client | One request more. It wins: the client cannot lie or forget |
| Counters for the quota | `SUM` for each request | They could be wrong one day. So a check compares them |
| Downloads through my service | Redirect to the storage | My bandwidth. In return, I control all headers, and deleting is valid at once |
| Roles in PostgreSQL | OpenFGA, SpiceDB | I write the query myself. In return, moving a folder and its rights is one transaction |
| Text is always `text/plain` | Showing HTML | No preview of web pages. In return, a whole class of attacks is gone |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. What is a presigned URL, and what does it protect?
2. Why does a one-time link need `POST`?
3. What is backpressure?

**Intermediate**

4. How does an upload continue after a break?
5. How do you stop parallel uploads from exceeding a quota?
6. How do you find out who may see a file, ten folders deep?
7. Why a separate origin for downloads?

**Advanced**

8. A user says: "I deleted everything, and it still says that my space is full." How do you proceed?
9. After a deployment, memory rises to 2 GB within an hour, then the container is killed. What do you check?
10. You now have 10 million users and 50 PB. What changes?

<details><summary>Show</summary>

**1.** An address with a signature, made with my secret key. It allows one operation on one object for a short time. I also sign the size, so nobody can send more than announced. Whoever has it can use it, so it lives only for minutes and never appears in logs. It says nothing about rights. I check these before I sign.

**2.** Mail scanners, chat previews and browsers open links by themselves with `GET`. This method must be safe, so it may not change anything. My `GET` shows a page with the name and a button. Only the button sends `POST` and counts. The page needs no script.

**3.** The receiver tells the sender to slow down. If a phone reads slowly and I read quickly from the storage, the difference collects in my memory. With `pipeline` in Node, reading stops until the phone has taken the last piece. It works in both directions, also when a client uploads faster than the storage writes.

**4.** The server decides how far it is. The client asks with `HEAD`, gets the offset, and sends the rest with `PATCH` and this offset. If the offset is wrong, it gets `409`, so there is no gap and no double piece. On my side, full parts go to the storage while they arrive. The rest, which is too small for a part, is kept as an object of its own. A lock makes sure that only one request writes.

**5.** Reading and then writing is wrong, because two requests read the same number. I use one `UPDATE` with the condition in `WHERE`. The database locks the row, and the second request sees the new value. The space is reserved when the upload is announced. Otherwise 20 uploads would start, and most of them would fail after an hour.

**6.** The roles are on folders. A recursive query climbs from the folder to the root, joins the roles of this person, and takes the highest. It is one query for at most 20 levels. Lists are easier here, because all files of one folder have the same role. If I needed "all files that I can see" for a search, I would have to store the inherited rights as well.

**7.** A browser gives a script the rights of the origin it comes from. If a user uploads HTML and I show it on my origin, it can use the session of whoever opens it. On another origin there is nothing to steal. In addition I send `attachment`, the type that I detected, `nosniff` and `sandbox`. Each of them alone would probably be enough, but browsers and mistakes change.

**8.** First I compare the counters with the sum of the files. If they agree, it is not a bug: open uploads reserve space, and files of other people in shared folders count for the owner. The page should show this. If they differ, I look for the day when it began, and for the event that was not counted, for example a worker that was killed while it rejected a file. I find the cause before I repair the number. Then I correct all accounts with a difference, and ask why the alert on this check did not fire.

**9.** Memory that grows with traffic is a leak or a missing brake. I compare heap and resident memory. If the heap grows, two heap snapshots show what collects: buffers of parts that nobody waited for, or a map of uploads that is never cleaned. If only the resident memory grows, it is outside JavaScript, for example pictures or buffers. Then I look at running downloads: if this number only rises, streams stay open when clients leave. Because it began with the deployment, I go back first, and compare the changes then.

**10.** The bytes are the easy part, because object storage grows. Traffic is the expensive part, so downloads go through a CDN with signed addresses, and the regions get their own buckets. Metadata of 10 million people does not fit well into one PostgreSQL. I would split by owner, because a whole tree belongs to one owner, and sharing needs an index of its own across the parts. Equal files are stored once, by hash, within an account and not across accounts, because otherwise somebody could find out whether a file already exists. The check of files becomes the largest computer cost, so it gets its own queues by size.

</details>

## Be ready to show

- An upload that you interrupt three times, and the matching hash at the end
- The memory graph during one gigabyte in each direction
- The simple quota check that fails, next to the right one
- Your ZIP bomb, the rejection, and the line of code that stopped it

---

← [Rubric](rubric.md) · [Project brief](README.md) →

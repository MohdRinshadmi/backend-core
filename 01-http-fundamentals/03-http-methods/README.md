# Topic 03 — HTTP Methods

> The method states the client's intent. Caches, proxies, browsers and retry logic act on it without knowing anything about your app.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 12 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Think of a **library desk**. The book is the resource and the verb is what you ask for:

- **GET**: "May I read this book?" Nothing changes, however often you ask.
- **POST**: "Please register this new book." Ask twice and you get two entries.
- **PUT**: "Make the record for shelf 42 exactly this card." Doing it twice leaves the same card.
- **PATCH**: "On that card, correct the spelling of the author."
- **DELETE**: "Remove book 42." Once it is gone, asking again leaves it gone.
- **HEAD**: "Just tell me if you have it and how thick it is."
- **OPTIONS**: "What am I allowed to do here?"

## The methods

| Method | Intent | Safe | Idempotent | Cacheable | Typical success |
|---|---|---|---|---|---|
| GET | Read a representation | yes | yes | yes | 200 |
| HEAD | GET without the body | yes | yes | yes | 200 |
| OPTIONS | Ask what is allowed | yes | yes | no | 204 |
| POST | Process this; create; run an action | no | no | rarely | 201, 200, 202 |
| PUT | Make the resource at this URL equal to this body | no | yes | no | 200, 201, 204 |
| PATCH | Apply this partial change | no | not guaranteed | no | 200, 204 |
| DELETE | Remove it | no | yes | no | 204 |

**Safe** means the client is not asking for a state change. **Idempotent** means sending it N times has the same intended effect as once. Topics 16 and 17 go deep on both.

## How to choose

**POST or PUT?** Ask who picks the URL. `POST /orders` lets the server assign an ID. `PUT /users/42/avatar` targets a URL the client already knows.

**PUT or PATCH?** PUT replaces everything, so a field you leave out is removed. PATCH changes only what you send.

```
Stored:  { "name": "Ada", "email": "ada@x.io", "role": "admin" }

PUT   { "name": "Ada L." }   →  { "name": "Ada L." }                  email and role are gone
PATCH { "name": "Ada L." }   →  { "name": "Ada L.", "email": ..., "role": ... }
```

PATCH has two standard body formats:

- **JSON Merge Patch** (`application/merge-patch+json`): send the fields to change; `null` deletes a field. Simple, but it cannot set a field to null or edit one array element.
- **JSON Patch** (`application/json-patch+json`): a list of operations such as `{"op":"add","path":"/tags/-","value":"new"}`. More powerful, and not idempotent when it appends.

## Code

```ts
import http from "node:http";

type User = { name: string; email?: string };
const users = new Map<string, User>();

const handlers: Record<string, (id: string, body: any, res: http.ServerResponse) => void> = {
  GET: (id, _b, res) => {
    const u = users.get(id);
    res.writeHead(u ? 200 : 404, { "Content-Type": "application/json" })
      .end(JSON.stringify(u ?? { error: "not found" }));
  },
  PUT: (id, body, res) => {
    const existed = users.has(id);
    users.set(id, body);                          // full replacement
    res.writeHead(existed ? 204 : 201).end();
  },
  PATCH: (id, body, res) => {
    const u = users.get(id);
    if (!u) return void res.writeHead(404).end();
    users.set(id, { ...u, ...body });             // merge
    res.writeHead(204).end();
  },
  DELETE: (id, _b, res) => { users.delete(id); res.writeHead(204).end(); },
};

http.createServer(async (req, res) => {
  const id = req.url!.match(/^\/users\/(\w+)$/)?.[1];
  if (!id) return void res.writeHead(404).end();
  const handler = handlers[req.method!];
  if (!handler) return void res.writeHead(405, { Allow: Object.keys(handlers).join(", ") }).end();
  let raw = "";
  for await (const chunk of req) raw += chunk;
  try { handler(id, raw ? JSON.parse(raw) : undefined, res); }
  catch { res.writeHead(400).end(); }
}).listen(3000);
```

This skips validation to keep the methods visible. A real `PATCH` must whitelist fields, or a client can send `{"role":"admin"}` (mass assignment, Module 08).

## In production

- Return `405` with an `Allow` header for a known URL with the wrong method, and `404` for an unknown URL.
- Not every action is CRUD. `POST /orders/42/cancel` is clearer than forcing it into a PATCH.
- For a search too large for a URL, `POST /search` is widely used. The cost is losing caching and safe retries.
- Some proxies and clients treat a GET body as undefined behaviour. Do not rely on one.

## Common mistakes

- `GET /users/42/delete`. Link prefetchers, crawlers and browser previews will call it.
- Calling something PUT while it merges fields. Clients that trust the semantics will lose data or be surprised.
- Returning an error for a repeated DELETE and assuming that breaks idempotency. Idempotency is about the state on the server, so a second call may return 404.

## Advantages and disadvantages

**Advantages**

- Every tool understands the intent: caches store GET, proxies retry idempotent methods.
- A few verbs cover most operations, so APIs are predictable.

**Disadvantages**

- Some actions ("merge these accounts") do not map neatly to a verb.
- Nothing enforces the meaning. A badly written GET can still delete data.

## When to use it, and when not

**Use it when**

- Follow the standard meaning whenever your endpoint is about a resource.
- Use `POST /thing/:id/action` for real actions.

**Avoid it when**

- Do not invent custom verbs. Proxies and clients may reject them.
- Do not force RPC-style or streaming systems into CRUD verbs. See gRPC and WebSockets in Module 03.

## Interview questions

**Is PATCH idempotent?** Not by definition. `{"name":"Ada"}` happens to be; "append to tags" is not.

**Why does idempotency matter to a proxy?** When a connection dies mid-request, it may automatically retry an idempotent method. It must not retry a POST.

## Exercises

1. Pick a method and URL: upload a profile photo; mark all notifications read; like a post; check whether a 2 GB file exists.
2. A client sends PUT without the `email` field and the email disappears. Bug?

<details><summary>Answers</summary>

1. `PUT /users/me/photo`; `POST /notifications/read-all`; `PUT /posts/1/like` (idempotent, so a double tap is harmless); `HEAD /files/1`.
2. No, that is what PUT means. The client should send the full resource or use PATCH.
</details>

## Summary

The method states intent. GET and HEAD read. POST creates or acts and is not safe to repeat. PUT replaces and DELETE removes, and both can be repeated. PATCH changes part of a resource. Infrastructure relies on these meanings, so breaking them causes data loss, not only bad style.

## Quiz

1. Which method replaces a whole resource?
2. Is POST idempotent?
3. What must accompany a 405 response?
4. What does HEAD return?
5. Which status fits a POST that created something?

<details><summary>Quiz answers</summary>

1. PUT.
2. No.
3. An `Allow` header.
4. The headers GET would return, with no body.
5. 201, with a `Location` header.

</details>

## Runnable code

- [code/methods.ts](code/methods.ts): One resource with GET, HEAD, PUT, PATCH, DELETE and OPTIONS, and checks of which ones can be repeated

---

← [HTTPS](../02-https/) · [HTTP Request Lifecycle](../04-request-lifecycle/) →

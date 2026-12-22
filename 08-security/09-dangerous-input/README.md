# Topic 09 — Dangerous Input

> A file name, a JSON object, a line of text, a small archive. Each can bring down a server that does not expect it.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

The **goods entrance of a warehouse**. Everything that arrives looks like an ordinary parcel.

On one, the address reads "Shelf 4, then out of the door, and into the safe" (**path traversal**).

One contains a new house rule, and the worker pins it to the notice board. From now on it applies to everyone (**prototype pollution**).

One has a puzzle on it: "Please check all possible orders of these 30 items." The worker begins, and the queue behind them waits for years (**ReDoS**).

One is as small as a matchbox, and when opened it inflates to a hall full of foam (**decompression bomb**).

A good goods entrance does not only ask *from whom*. It measures, weighs and opens **with a limit**.

## 1. Path traversal

```ts
fs.readFile(path.join(UPLOADS, req.query.file));        // file = "../../etc/passwd"
```

Four versions from the script:

| Name | `join` | Remove `../` | `startsWith` | Correct |
|---|---|---|---|---|
| `../config.txt` | **leak** | 404 | 400 | 400 |
| `....//config.txt` | 404 | **leak** | 404 | 404 |
| `../uploads-private/salary.txt` | **leak** | 404 | **leak** | 400 |

- Removing `../` turns `....//` into a new `../`.
- `startsWith("/srv/uploads")` also applies to `/srv/uploads-private`. The separator at the end is missing.

```ts
const p = path.resolve(UPLOADS, name);
const rel = path.relative(UPLOADS, p);
if (rel === "" || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) throw new BadRequest();
```

If users can create symbolic links, also compare `fs.realpath`.

**Better still: no name from outside at all.** Save uploads under a random ID, and keep the original name in the database only for display.

The same thing with archives is called **Zip Slip**: an entry in a ZIP is called `../../app/server.js`. Check every entry like a name from outside.

## 2. Prototype pollution

In JavaScript, every object inherits from `Object.prototype`. Whoever writes there changes *all* objects.

```ts
merge({}, JSON.parse('{"__proto__":{"isAdmin":true}}'));
({}).isAdmin;                                           // true, for everyone, until the restart
```

Typical places: your own deep `merge`, `set(obj, "a.b.c", value)`, parsers for query strings, old versions of libraries.

What helps:

- Refuse the keys `__proto__`, `constructor` and `prototype`.
- `Map` for keys that come from outside, or `Object.create(null)`.
- `Object.hasOwn(obj, key)` in place of `obj[key]` or `in`.
- A schema at the entrance that lets only known fields through.
- Start Node with `--disable-proto=delete` as a second layer.

## 3. ReDoS

```ts
/^(\w+\s?)*$/.test("aaaaaaaaaaaaaaaaaaaaaaaa!");
```

The regular expression can divide the letters in countless ways, and since the `!` does not fit, it tries them all. Each further letter **doubles** the time. With 24 letters it takes a few hundred milliseconds, and with 40 several hours.

In Node the event loop stands still meanwhile (Module 07, Topic 02). **One request stops the server for everyone.**

Warning signs: a repetition within a repetition, such as `(a+)+` or `(\w+\s?)*`, and alternatives that overlap, such as `(a|a)*`.

What helps:

- **Limit the length first.** 100 characters for a name are enough.
- Write it so that there is only *one* way to match: `/^\w+(?:\s\w+)*\s?$/`.
- For expressions from users: RE2, whose time grows only linearly.
- Often no regex is needed: `split`, `new URL`, a parser.

## 4. Size and depth

- **Decompression bomb:** 49 kB become 50 MB in the script. With nested ZIPs it is far more. `gunzipSync(data, { maxOutputLength })`, and check the limit *while* unpacking.
- **Body:** Node has no limit of its own. Set one (Express: 100 kB by default for JSON).
- **Pictures:** a small PNG can have 50,000 × 50,000 pixels. Check the dimensions before decoding.
- **Depth:** deeply nested JSON or GraphQL makes recursive code overflow the stack.
- **Number:** 10,000 IDs in one request is one request for the rate limiter, and 10,000 for the database.

## 5. Deserialisation

`JSON.parse` only creates data. Other formats create *objects and run code*: Java serialisation, Python's `pickle`, PHP's `unserialize`, some YAML loaders, and everything with `eval`. Never use them for data from outside.

With XML, switch off external entities (**XXE**). They can read files and call addresses.

## In production

- Validate at the entrance with a schema: type, length, number, range (Module 03, Topic 02).
- Set limits at several points: proxy, framework, application.
- Process files in a separate process with little memory, a time limit and no network.
- Fuzzing finds what nobody thinks of: random inputs against your parsers, in the pipeline.

## Common mistakes

- Checking the name before decoding. `%2e%2e%2f` becomes `../` only afterwards.
- Trusting `Content-Length` or the file extension.
- Limits only on the number of requests, and not on their size.

## Advantages and disadvantages

**Advantages of strict limits**

- Whole classes of attacks disappear, including unknown ones.
- Memory and time can be planned.

**Disadvantages**

- Some honest users bump into a limit. Say clearly which one, with 413 or 400.

## When to use it, and when not

**Use it when**

- Everywhere where data comes from outside, including from partners and from files.

**Avoid it when**

- Do not check the same thing in each layer again. Once at the boundary, and then use types that can only be created after the check.

## Interview questions

**How do you prevent path traversal?** Best by not using names from outside. Otherwise resolve the path and check that the result lies inside the folder, with the separator.

**What is ReDoS?** A regular expression with exponential backtracking. A short, specially built text then blocks the process for a very long time.

## Exercises

1. `if (p.startsWith("/data/user1"))`. Which folder gets through by mistake?
2. Is `/^(\d+,?)+$/` dangerous?

<details><summary>Answers</summary>

1. `/data/user10`, for example. Compare with the separator at the end.
2. Yes. The comma is optional, so digits can be divided in many ways. Better: `/^\d+(?:,\d+)*,?$/`.
</details>

## Summary

Even data without a command in it can be dangerous. Resolve paths and check the result, or better, use your own IDs. Do not let outside keys reach the prototype, and use Map or a schema. Write regular expressions with only one way to match, and limit the length. Limit sizes while unpacking. Never use formats that create objects with code for data from outside.

## Quiz

1. Why is removing `../` not enough?
2. What does `__proto__` in a JSON object do?
3. What makes a regex dangerous?
4. What is Zip Slip?
5. Why is `pickle` dangerous for foreign data?

<details><summary>Quiz answers</summary>

1. `....//` becomes `../` by the removal itself.
2. With a careless merge, it changes the prototype of all objects.
3. Nested or overlapping repetitions, with which the same text can be divided in many ways.
4. An entry in an archive has a name that leads out of the target folder.
5. Loading can execute code.

</details>

## Runnable code

- [code/input.ts](code/input.ts): Path traversal against four versions of a check, prototype pollution, a regex whose time explodes, and a decompression bomb

---

← [Broken Access Control](../08-broken-access-control/) · [Encryption and TLS in Practice](../10-encryption-and-tls/) →

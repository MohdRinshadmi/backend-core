# Topic 03 — Cross-Site Scripting (XSS)

> XSS is injection into a page. Text from a stranger runs as a script in the browser of your users.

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

A **notice board in a company**. Anyone may hang up notes.

Somebody hangs up a note that looks like an official instruction: "All employees: please leave your key at the front desk." Colleagues see the board, trust it, and obey (**the browser trusts everything that comes from your page**).

The company does not have to forbid notes. It puts each one behind glass with the label "Note from a guest" (**encoding**). Everyone can read what is there, and nobody takes it for an instruction.

## What an attacker can do with it

The script runs **as your page**, in the session of the victim. It can:

- do everything the user can do: order, change the e-mail address, delete.
- read everything the user sees.
- show a false login form.

An `HttpOnly` cookie prevents the theft of the session. It does not prevent the script from using the session on the spot.

## Three kinds

| Kind | Where the text comes from | Example |
|---|---|---|
| **Stored** | From your database, hits everyone | Comment, user name, file name |
| **Reflected** | From the request, the victim clicks a link | `/search?q=<script>…` |
| **DOM-based** | Only in the browser, the server never sees it | `el.innerHTML = location.hash` |

## The answer: encode at output, for the place

The same text is dangerous in different ways, depending on where it ends up. So encoding happens when **writing the page**, not when storing.

| Place | What to do |
|---|---|
| Text: `<p>HERE</p>` | Replace `& < > " '` with entities |
| Attribute: `title="HERE"` | The same, **and always use quotes** |
| Link: `href="HERE"` | Also check the scheme: only `http`, `https`, `mailto` |
| Data in a script | JSON, and `<` written as `\u003c` |
| Directly as code, in `onclick`, in CSS | Do not do it at all |

### Three traps that the script shows

**Attribute without quotes.** `<input value=HERE>` with the text `x onmouseover=alert(1)`. There is no special character to encode, and a space is enough to add an attribute.

**Links.** `javascript:alert(1)` contains nothing that would be encoded either. Parse the URL and compare the scheme with a list. Spellings such as `JaVaScRiPt:` or with a line break inside are then harmless, because the parser normalises them.

**JSON inside a script.** `JSON.stringify` leaves `</script>` unchanged. The browser looks for exactly that before it understands any JavaScript, and ends your script in the middle of the text.

## Let the template do it

Nobody remembers 400 places. React, Vue, Svelte, Angular and most template languages encode by themselves. The dangerous way has a warning in its name:

| Tool | Look for this in reviews |
|---|---|
| React | `dangerouslySetInnerHTML`, `href={userInput}` |
| Vue | `v-html` |
| Templates | `{{{ }}}`, `\| safe`, `<%- %>` |
| DOM | `innerHTML`, `document.write`, `insertAdjacentHTML` |

In the DOM use `textContent`.

## When users may write HTML

A comment with bold text needs real HTML. Then **sanitise**: parse, keep only allowed tags and attributes, and write it anew. Use a proven library (DOMPurify), and never your own regular expressions.

The script's filter removes `<script>`. Three simple tricks get through: `<scr<script>ipt>`, `<script >` and `<svg onload=…>`. Markdown is no protection either, as long as it lets HTML through.

## Second layer

- **CSP** (Topic 04): even if a script gets into the page, the browser does not run it.
- `HttpOnly` cookies.
- `nosniff` and the right `Content-Type`: a JSON answer with type `text/html` is an XSS hole.
- Uploads from another domain (Module 01, Topic 09).
- **Trusted Types**: the browser refuses plain text in `innerHTML`.

## In production

- JSON APIs too: names are stored there that appear later in an admin tool. Support staff are popular targets.
- E-mails and PDFs are made from HTML as well.
- Foreign scripts (analytics, chat) run with the full rights of your page. Each one is a decision (Topic 12).

## Common mistakes

- Encoding when storing. The app then displays `&amp;amp;`, and for another place it was the wrong encoding anyway.
- Believing that `<script>` is the only way. Every `on…` attribute is one.
- Checking a URL with `startsWith("http")`. It is better to parse it.

## Advantages and disadvantages

**Advantages of encoding at output**

- Every text can be displayed, even `<b>` and code samples.
- Stored data stays unchanged and usable for other purposes.

**Disadvantages**

- It depends on the place. Without an automatic template, one will be forgotten.

## When to use it, and when not

**Use it when**

- Encode: always when a value gets into HTML. Sanitise: only if HTML is wanted.

**Avoid it when**

- Do not encode in JSON answers. There, `JSON.stringify` and the right `Content-Type` are enough. The place of output decides.

## Interview questions

**Stored or reflected XSS?** Stored lies in the database and hits everyone who opens the page. Reflected comes back with the request, so the victim has to follow a prepared link.

**Does `HttpOnly` protect against XSS?** Only against reading the cookie. The script can still send requests in the user's name.

## Exercises

1. `<a href="${escape(url)}">`, and `url` comes from the profile. What is still missing?
2. A server sends `{"name":"<script>alert(1)</script>"}` with `Content-Type: text/html`. Is that a problem?

<details><summary>Answers</summary>

1. A check of the scheme. `javascript:` contains no characters that would be encoded.
2. Yes. Whoever opens the address directly gets a page with a script. Send `application/json` and `nosniff`.
</details>

## Summary

With XSS, text from a stranger runs as a script in your page, with the rights of the victim. Encode at output, to suit the place: text, attribute with quotes, link with a checked scheme, data in a script. Let the template do it and look for the exceptions. If HTML is wanted, sanitise with a library. CSP and HttpOnly are the second layer.

## Quiz

1. When do you encode: when storing or at output?
2. Why do attributes need quotes?
3. Why does encoding not help against `javascript:` links?
4. What does DOM-based mean?
5. What does sanitising do?

<details><summary>Quiz answers</summary>

1. At output, because the right encoding depends on the place.
2. Without quotes, a space is enough to start a new attribute.
3. The text contains no characters that would be encoded. The scheme has to be checked.
4. The mistake happens in the JavaScript of the page, without the server seeing it.
5. It parses HTML and keeps only allowed tags and attributes.

</details>

## Runnable code

- [code/xss.ts](code/xss.ts): Attacks on text, attributes, links and data inside a script, the encoding that fits each, and a template that encodes by itself

---

← [Injection](../02-injection/) · [CSP and Security Headers](../04-csp-and-security-headers/) →

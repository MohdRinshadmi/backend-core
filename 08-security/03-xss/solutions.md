# Cross-Site Scripting (XSS) — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** There are no quotes around the attribute, so a space ends the value. The text contains no character that `esc` knows.

**2.** In the browser when parsing. At that time it is already decided what is a tag and what is text. The decoded character is only displayed.

**3.** (a) stored, (b) DOM-based, (c) reflected.

## B. Build

**4.** As in part 5 of the script: every value goes through `esc`, unless it is an object of class `Raw`. That can only be created on purpose, and is easy to search for.

**5.** `esc` for title and field (with quotes), `forScript` for the script. Plus a CSP with a nonce.

**6.** Upper case, leading spaces, tab or line break inside, `data:`, `vbscript:`, `//evil.example` (allowed, but leads to another site). Compare the parsed scheme, not the text.

**7.** DOMPurify with `ALLOWED_TAGS: ["b","i","a"]` and `ALLOWED_ATTR: ["href"]`. Test `onerror`, `svg`, `javascript:`, nested and unclosed tags.

## C. Reason

**8.** Tomorrow there will be an app, an e-mail and a CSV export, each with different rules. Searching and sorting also work on distorted text. And old data remains unprotected if the rule changes.

**9.** CSP is the second layer. It does not stop HTML from being injected: false forms, changed links, hidden content. Old browsers and weak rules are gaps as well.

**10.** Very. The customer writes the text, the administrator opens it, and the script runs with their rights. Network limits do not help, because the browser is inside.

# Cross-Site Scripting (XSS) — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A language with a typed output
Write a template engine with different types for text, attribute, URL and script, so that the wrong use is a compile error.

## 2. Trusted Types
Switch on `require-trusted-types-for 'script'` in an existing page in report mode. Collect the reports, and remove one place after another.

## 3. Safe Markdown
Markdown with images, links and code, without raw HTML. Think of `[x](javascript:…)`, images that reveal who opened the page, and links to false login pages.

## 4. A foreign widget
Customers should be able to place their own HTML and JavaScript on their page of your platform. How do you separate it from your sessions?

**Hint:** own domain, not only a subdomain, and `iframe` with `sandbox`. Look at what the Public Suffix List is for.

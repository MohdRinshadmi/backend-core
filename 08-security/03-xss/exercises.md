# Cross-Site Scripting (XSS) — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/xss.ts`. Why does the text in part 2 break out, although `esc` has run?
2. Where does the encoded text end up again as `<`, and why is that not dangerous there?
3. Stored, reflected or DOM-based: (a) a file name in the upload list, (b) `document.write(location.search)`, (c) "No results for …".

## B. Build

4. Write the template tag `html` with automatic encoding and an explicit exception.
5. Build a page that shows search terms safely: in the title, in the field, and in a script.
6. Write `safeUrl`, and test it with ten spellings of `javascript:`.
7. Allow `<b>`, `<i>` and links in comments, with a library. Write tests for five attacks.

## C. Reason

8. Why is encoding when storing a bad idea, even if there is only one web page?
9. "We have a CSP, so we can drop the encoding." What do you say?
10. An XSS is found in the admin tool, which only employees can reach. How urgent is it?

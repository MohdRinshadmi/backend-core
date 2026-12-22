# Cross-Site Scripting (XSS) — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is XSS?
2. Which three kinds are there?
3. How do you prevent it?

## Intermediate

4. Why does the encoding depend on the place?
5. Which dangers remain in React?
6. Encoding or sanitising?

## Advanced

7. How does XSS relate to CSRF protection?
8. How do you bring data safely from the server into a script of the page?
9. You inherit an old application with many holes. What do you do?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An attacker gets a script into a page that runs in the browser of other users, with the rights of that page.

**2.** Stored, reflected, DOM-based.

**3.** Encode automatically at output, sanitise wanted HTML, and CSP as the second layer.

**4.** Text, attribute, URL and script have different rules on which character ends what. The same encoding is enough in one place and useless in another.

**5.** `dangerouslySetInnerHTML`, links from data, direct access to the DOM by reference, data in the first HTML for the client, and foreign packages.

**6.** Encoding shows the text as it is. Sanitising lets selected HTML take effect. Only use the second if formatting is wanted.

**7.** XSS breaks every CSRF protection. The script runs on the right origin and can read tokens. So solve XSS first.

**8.** As JSON in an element with `type="application/json"` or an attribute, with `<` escaped. Or through a separate request.

**9.** CSP in report mode to find out what is there, `HttpOnly`, then a template that encodes by default. Work through the exceptions by risk: first places with stored data from users.

</details>

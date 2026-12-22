# Server-Side Request Forgery (SSRF) — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/ssrf.ts`. Which of the six attacks does the list of names stop, and why only this one?
2. What does `new URL("http://0x7f.1/").hostname` give? Try it.
3. Why does the script try each address twice?

## B. Build

4. Add limits to `safe`: 5 seconds, 5 MB, only pictures.
5. Write a list of allowed hosts with wildcards such as `*.partner.example`, without mistakes at the border.
6. Build a link preview (title and picture) with a safe fetch. Remember that the picture is another address.
7. Write tests with the addresses in the cheat sheet.

## C. Reason

8. Your service only returns "reachable" or "not reachable". Is that a danger?
9. Customers want to send webhooks to `http://192.168.1.50` in their own office. What do you answer?
10. Which measure would you take first, if you had just one hour?

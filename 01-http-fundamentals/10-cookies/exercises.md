# Cookies — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Open DevTools → Application → Cookies on a site you are logged into. Which cookies lack `HttpOnly`?
2. Type `document.cookie` in the console. Why do you see fewer cookies than in the panel?
3. Log in with `curl -c jar.txt`, then look at the file. What is stored?

## B. Build

4. Run `code/cookies.ts`. Change one character of a signed cookie. What happens, and why?
5. Set two cookies in one response.
6. Remember a theme (`dark` or `light`) for a year. Which attributes, and why not `HttpOnly`?
7. Validate that theme value on the server.

## C. Reason

8. A cookie holds `user_id=42`, signed but with no expiry inside. A laptop is stolen. What is the problem?
9. An attacker controls `blog.example.com`. Your app is on `app.example.com`. What can they do with cookies?
10. Why does a login in an iframe on a partner's site stop working?

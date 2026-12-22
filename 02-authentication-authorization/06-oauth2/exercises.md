# OAuth 2 — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script and match each function to the steps of the flow.
2. Click "Sign in with Google" on any site and look at the address bar. Find `client_id`, `scope`, `state` and `redirect_uri`.
3. Why does the app receive a code and not the token directly?

## B. Build

4. In the script, remove the `state` check. Describe the attack that now works.
5. Register a GitHub OAuth app and complete the flow with `localhost` as the redirect.
6. Write a client-credentials client that caches its token.
7. Protect an API route by scope.

## C. Reason

8. A mobile app ships with a client secret inside. What is the risk?
9. Redirect URIs are matched by prefix `https://app.com/`. Your site has an open redirect at `/go?to=`. Combine them.
10. An app asks for "full access to your Drive" to save one file. What would be better?

# OAuth 2 — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What problem does OAuth 2 solve?
2. Name the four roles.
3. What is a scope?

## Intermediate

4. Explain the authorization code flow.
5. What is PKCE?
6. When do you use client credentials?

## Advanced

7. Why was the implicit flow dropped?
8. Scope or permission?
9. What is a mix-up attack?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Letting an app use part of a user's account at another service without knowing the password.

**2.** Resource owner, client, authorization server, resource server.

**3.** A named limit on what a token may be used for.

**4.** Redirect to the provider, user consents, browser returns with a code, the app exchanges the code for tokens directly.

**5.** The client sends the hash of a random secret first and the secret itself later, proving it started the flow.

**6.** When a service acts as itself, with no user involved.

**7.** It returned tokens in the URL, where they leaked, and it could not be protected by PKCE.

**8.** A scope is what the user allowed the app to do. A permission is what the user may do. A request needs both.

**9.** A client using several providers is tricked into sending one provider's code to another. Checking the `iss` parameter in the response prevents it.

</details>

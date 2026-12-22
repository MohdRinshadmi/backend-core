# JSON Web Tokens — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a JWT?
2. What are its three parts?
3. Can a user read or change it?

## Intermediate

4. Which claims do you check?
5. HS256 or RS256?
6. What is a JWKS?

## Advanced

7. Explain algorithm confusion.
8. How do you rotate signing keys?
9. What are alternatives to JWT?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A signed JSON object, encoded so it can be put in a URL or header.

**2.** Header, payload and signature.

**3.** Read, yes. A change breaks the signature.

**4.** `exp`, `iss` and `aud`, plus `nbf` if present, after the signature.

**5.** HS256 uses one shared secret for signing and checking. RS256 signs with a private key and checks with a public one, so verifiers cannot forge.

**6.** A JSON document with the issuer's public keys, found by `kid`.

**7.** The server expects RS256, but the library follows the header. The attacker sets HS256 and signs with the public key as the HMAC secret. Fix the algorithm on the server.

**8.** Publish the new one first, wait for caches, switch signing, keep the old key until its last token expires.

**9.** Opaque tokens with introspection, PASETO (no algorithm choice), or Biscuit and macaroons, which can be narrowed by their holder.

</details>

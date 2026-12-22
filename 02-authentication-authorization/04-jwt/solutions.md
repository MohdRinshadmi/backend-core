# JSON Web Tokens — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The header and payload completely. The signature is binary.

**2.** A valid token is a login. Whoever receives it can use it until it expires.

**3.** It mixes units. `Date.now()` is in milliseconds, so the token would be valid for tens of thousands of years. Use `Math.floor(Date.now() / 1000) + 600`.

## B. Build

**4.** The `alg: none` one. It is still rejected, as "unknown key", because there is no `kid`, but for the wrong reason. Add a `kid` and it fails as "bad signature". This verifier always uses ES256, which is what protects it.

**5.** Branch on `alg` with HS256 using the public key PEM as the secret. Sign your own payload with HMAC and that PEM, as the script does, and it is accepted. Keep it in a sandbox.

**6.** `[...keys].map(([kid, k]) => ({ ...k.publicKey.export({ format: "jwk" }), kid, use: "sig", alg: "ES256" }))`.

**7.** Put a UUID in `jti`. On revocation store it until `exp`. Check it after the signature.

## C. Reason

**8.** Both must pass, so the result is the same. But nothing in the payload can be believed before the signature is verified, and a fixed order avoids mistakes.

**9.** A token given to a low-trust service, or obtained by it, can be replayed against payments.

**10.** It may exceed header limits (often 8–16 KB), it slows every request, and permissions remain outdated until expiry. Send roles or IDs, and look permissions up.

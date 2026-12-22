# OpenID Connect — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** `id_token_signing_alg_values_supported` and `jwks_uri`.

**2.** The keys and their `kid` values rotate. That is why you must not hard-code them.

**3.** `prompt=login`, or `max_age=0`. Then check `auth_time`.

## B. Build

**4.** Its `aud` names a different client. Accepting it would let that app log in as its users in yours.

**5.** For Google, compare `hd` with the domain you expect. Do not take the part of the email after `@`.

**6.** Look up `(issuer, subject)`. If absent, create the user and identity in one transaction. A primary key on both columns handles races.

**7.** Run the flow while they are logged in, then add the new `(iss, sub)` to their account. Refuse if it already belongs to somebody else.

## C. Reason

**8.** Ask them to prove ownership of the existing account first. Automatic linking is safe only if the provider is authoritative for that email and both sides verified it.

**9.** Its audience is the client. APIs that accept it ignore audience separation, and it contains personal data that will appear in logs.

**10.** Existing sessions continue, because they are yours. New logins fail, unless there is a second method.

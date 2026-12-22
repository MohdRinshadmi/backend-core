# API Keys and Service Authentication — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose

**1.** API key; OIDC federation (workload identity); HMAC signature; mTLS from a mesh, or service-account tokens.

**2.** The recognisable prefix. A scanner cannot tell random text from any other hash.

**3.** A leak from the weaker environment would open the stronger. Put the environment in the prefix.

## B. Build

**4.** The signature no longer matches, because the path is part of the signed text.

**5.** Include a random ID in the signature, store it for ten minutes, and refuse repeats.

**6.** Write at most once a minute per key, or collect in memory and store in batches.

**7.** Store an array per key, and let each route name the scope it needs. Return 403 when it is absent.

## C. Reason

**8.** No. Git history keeps it, and clones and forks have copies. Revoke it.

**9.** Probably the client signs a string and the server signs bytes decoded or encoded differently. Sign and verify the raw bytes.

**10.** You cannot tell who called. You cannot revoke one. A single leak opens everything, and rotation must happen everywhere at once.

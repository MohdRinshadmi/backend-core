# Password Hashing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It roughly doubles, and memory use does too. Memory is about `128 × N × r` bytes.

**2.** No, because the salts differ. An attacker cannot even see that they share a password.

**3.** 26^8 ≈ 209 billion, so about 21 seconds. At 10 hashes per second it would take over 600 years.

## B. Build

**4.** It makes an unknown email take as long as a wrong password. Without it, unknown users answer almost instantly, so an attacker can list your users.

**5.** `const peppered = createHmac("sha256", PEPPER).update(pw.normalize("NFKC")).digest("base64")`, then hash that. Store a pepper version, so it can be rotated.

**6.** Take the SHA-1, send only its first five characters to the Pwned Passwords range API, and look for the rest in the answer.

**7.** Count failures per account and per IP, with growing delays. Avoid a hard account lock, because attackers could use it to lock out real users.

## C. Reason

**8.** Store `scrypt(md5hash)` for every row now, marked as wrapped. At the next login, verify through both and replace with a plain `scrypt(password)`.

**9.** Not as a replacement. The hash itself becomes the password: whoever steals it can log in. Use TLS, and hash on the server.

**10.** About 16. That is an easy denial of service, so limit rates and concurrency, or use a separate pool for hashing.

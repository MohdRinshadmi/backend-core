# Password Hashing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Crack your own database
Hash 1,000 common passwords with MD5, and again with scrypt. Write a dictionary attack and compare the times. Only on data you made yourself.

## 2. Reset flow
Build forgot-password completely: same answer for known and unknown emails, hashed single-use token, expiry, session revocation, and a notification email.

## 3. Migrate algorithms
Support bcrypt, scrypt and Argon2id behind one interface that reads the stored prefix, and upgrades at login. Report the share of users on each.

## 4. Hashing under load
Show with a load test how 100 simultaneous logins affect `/health`. Then limit the concurrency.

**Hint:** Node's async `scrypt` runs in the libuv thread pool, which has 4 threads by default and is shared with file access and DNS lookups.

# Encryption and TLS in Practice — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/encryption.ts`. Why does decrypting with the context `customer:2:iban` fail, although the key is right?
2. How can the attacker change `0100` to `9100` with CTR without knowing the key?
3. Which building block: (a) password, (b) webhook signature, (c) IBAN, (d) download link that is valid for an hour, (e) checksum of a backup?

## B. Build

4. Add a version byte to `seal` and `open`, and support two keys.
5. Write a program that rewraps all records to the new main key, can be interrupted, and continues where it stopped.
6. Encrypt a file of 1 GB as a stream, without keeping it in memory. Where is the problem when decrypting?
7. Write a check that warns 21 days before a certificate expires.

## C. Reason

8. "Our database is encrypted, so a leak is no problem." What do you ask?
9. Searching by last name is to work on encrypted data. Which options are there, and what does each reveal?
10. A test environment has a certificate of its own, and the client has `rejectUnauthorized: false`. What do you suggest?

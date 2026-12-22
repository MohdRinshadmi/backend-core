# Encryption and TLS in Practice — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between hashing, encrypting and encoding?
2. Symmetric or asymmetric?
3. Why should you not build cryptography yourself?

## Intermediate

4. What is an authenticated encryption?
5. What is a nonce, and what must not happen to it?
6. What does encryption at rest protect against?

## Advanced

7. How do you change the key for 500 million records?
8. How do you search in encrypted fields?
9. What does "harvest now, decrypt later" mean for you?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Hashing cannot be reversed. Encrypting can, with the key. Encoding can be reversed by anyone.

**2.** Symmetric: one key, fast, for data. Asymmetric: a pair of keys, slow, for signatures and agreeing on a key.

**3.** It looks right even when it is broken. Mistakes with nonces, tags or timing are not noticed in any test.

**4.** It provides secrecy and integrity in one. When decrypting, changes are noticed.

**5.** A value that is used only once per key. It must not repeat, but does not have to be secret.

**6.** Against stolen disks and backups. Not against attacks through the running application.

**7.** Envelope: only wrap the data keys again, in the background and in small portions, with a version on each record. The data itself stays unchanged.

**8.** Exactly, through an HMAC beside it. Ranges and parts only with weaker methods that reveal something, or after decrypting in memory.

**9.** Traffic recorded today could be read with a quantum computer later. For data that has to stay secret for a long time, switch on hybrid key exchange now. Usually an update of TLS is enough.

</details>

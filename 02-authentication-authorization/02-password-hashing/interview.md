# Password Hashing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. How do you store passwords?
2. What is a salt?
3. Hashing or encryption?

## Intermediate

4. Why should a password hash be slow?
5. What is credential stuffing?
6. Salt or pepper?

## Advanced

7. Why memory-hard functions?
8. How can a login form reveal which emails are registered?
9. How do you raise the cost for existing users?

---

## Answer sketches

<details><summary>Show</summary>

**1.** As a salted hash from a slow function such as Argon2id, scrypt or bcrypt.

**2.** Random data, unique for each user, mixed in so equal passwords give different hashes.

**3.** Hashing is one-way. Encryption can be reversed with the key.

**4.** To make each guess expensive for an attacker who has the database.

**5.** Trying username and password pairs leaked from other sites. Defences are MFA, breach checks and rate limits.

**6.** A salt is unique per user and stored with the hash. A pepper is one secret stored elsewhere.

**7.** GPUs have thousands of cores but little memory for each. Requiring megabytes per guess removes their advantage.

**8.** Through different messages, different timing, or through sign-up and reset forms. Make all of them uniform.

**9.** Store the parameters with each hash, and rehash after a successful login when they are below the current target.

</details>

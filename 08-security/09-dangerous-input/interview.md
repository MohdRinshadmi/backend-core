# Dangerous Input — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is path traversal?
2. Which limits should each request have?
3. Why is the file extension not enough for checking the type?

## Intermediate

4. What is prototype pollution, and how do you prevent it?
5. Explain ReDoS with an example.
6. What is a decompression bomb?

## Advanced

7. Why is ReDoS especially serious in Node?
8. How do you process files from users safely?
9. What is dangerous about deserialisation?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An input such as `../` leads out of the intended folder, and foreign files are read or written.

**2.** Size of the body, length of texts, number of elements, depth, time, and number of requests.

**3.** It is chosen by the user. Look at the first bytes and decode the file.

**4.** Keys such as `__proto__` from the input change the common prototype. Schema, `Map`, refuse the keys, and current libraries.

**5.** `(a+)+$` with many `a` and something else at the end. The engine tries every division, and each letter doubles the time.

**6.** A small archive that becomes gigabytes when unpacked. Remedy: a limit that applies while unpacking.

**7.** There is one thread for all requests. While the expression is running, nobody gets an answer, not even the health check.

**8.** Random name, limits, check the real type, process in an isolated place without network, and deliver from a different domain.

**9.** Some formats create arbitrary objects and call code while doing so. The attacker picks classes that cause damage together. Use pure data formats with a schema.

</details>

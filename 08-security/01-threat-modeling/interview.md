# Threat Modeling — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is threat modeling?
2. What does STRIDE stand for?
3. What is least privilege? Give an example.

## Intermediate

4. How do you find out which threats to handle first?
5. Where are trust boundaries in a typical web application?
6. What is the difference between a threat, a vulnerability and a risk?

## Advanced

7. How do you introduce threat modeling in a team that has no time?
8. You may implement only three security measures for a new SaaS product. Which?
9. Where does defence in depth end, and where does waste begin?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A structured way of asking early what can go wrong with a system, and what to do about it.

**2.** Spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege.

**3.** Only the rights that are really needed. The report service gets a database role that can only read, and only certain tables.

**4.** By likelihood and impact. Cheap measures against big risks first.

**5.** Between browser and server, at webhooks and foreign APIs, at uploads, between application and database, and between tenants.

**6.** A threat is what could happen. A vulnerability is the hole that makes it possible. Risk is how likely and how bad it is.

**7.** Small: fifteen minutes per feature, four questions in the ticket template, and a look at new arrows across boundaries in each review.

**8.** Depends on the model, but usually: secure login with MFA through a proven provider, access checks in one central place with tests, and automatic updates. Plus backups.

**9.** Each layer costs money and attention. It is worthwhile if it fails independently of the others, and if the damage justifies it. Three filters with the same blind spot are only one.

</details>

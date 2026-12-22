# Threat Modeling — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `api → worker`, as both lie in the same zone. Still worth asking: what if a job contains data from a user? The worker must not treat it as trusted only because the API passed it on.

**2.** (a) T, (b) I, (c) D, (d) E.

**3.** The query runs on a connection that has no table `users`. The database refuses, and the user gets a 500.

## B. Build

**4.** The most common gaps are the CI server, backups, the admin tool and foreign scripts on the page.

**5.** Go from boundary to boundary. Whoever collects freely forgets R and D.

**6.** Filter the result before sending it: compare with a list of allowed products. This layer also helps against bugs that nobody has thought of yet.

**7.** For example: log in as Bob, request Ada's order, expect 404. See Topic 08.

## C. Reason

**8.** One stolen laptop, one SSRF (Topic 07) or one infected dependency, and the attacker is in the internal network. Services have to identify each other as well (Module 02, Topic 10).

**9.** Look for something small that reduces it at once: switch the feature off by flag, or release it only for employees. If it is accepted, then by somebody with the authority, in writing, and with a date.

**10.** Stolen passwords, phishing, employees with too many rights, infected dependencies, lost backups, and failures at providers.

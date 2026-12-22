# Scaling Up and Out — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Vertical and horizontal scaling?
2. What does stateless mean?
3. What is autoscaling?

## Intermediate

4. Where do sessions go with several servers?
5. Why does scaling out the application often not help?
6. Which measure do you use for scaling workers?

## Advanced

7. What does the Universal Scalability Law say?
8. How do you prepare for a peak of 20 times the traffic at 8 p.m.?
9. How do you know how much reserve you need?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A larger machine, or more machines.

**2.** No server keeps anything that only it knows and that a later request needs.

**3.** The number of instances follows a measured value automatically.

**4.** Into a shared store such as Redis, or signed or encrypted into a cookie. Sticky sessions are only a stopgap.

**5.** Because the limit is something shared, usually the database.

**6.** Length of the queue, or better the age of the oldest message.

**7.** Throughput is limited by waiting for shared resources, and falls again through mutual coordination. There is a best number of nodes.

**8.** Load test, scale up beforehand, warm the caches, turn off what is not necessary, a queue or waiting room, limits against overload, and a plan for what happens if it is not enough.

**9.** From the steepest rise measured and the time until new instances help, and from the failure of one zone.

</details>

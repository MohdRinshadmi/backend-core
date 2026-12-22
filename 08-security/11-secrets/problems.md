# Secrets Management — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. An inventory
Find all secrets of a project: code, history, CI, images, hosting, wiki. Record for each: owner, age, rights, way to replace it. How many could you replace today?

## 2. A small vault
Write a service that stores secrets encrypted (Topic 10), gives them out by identity, logs every access, and knows versions. Where does *its* main key come from?

## 3. Rotation as a drill
Change the signing key and the database password of a running system under load, without a single failed request. Then do it in under ten minutes, without preparation.

## 4. Bait
Place a key that works nowhere, but triggers an alarm when used (*canary token*). Where would you put it, and what do you do when it goes off?

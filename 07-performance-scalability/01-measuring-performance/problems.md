# Measuring Performance — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Your own load generator
Fixed arrival rate, percentiles from a histogram, time measured from the planned start. Compare the results with autocannon against a server that hangs for two seconds every ten seconds.

## 2. Find it
Take one of your projects, set a goal, and write a diary: measurement, guess, change, measurement. How often was the first guess right?

## 3. Performance test in CI
A job that fails if p95 becomes 20% worse. Machines in CI vary greatly. How do you avoid false alarms?

**Hint:** run old and new version alternately on the same machine, and compare them instead of fixed numbers.

## 4. Capacity plan
An online shop expects eight times the traffic on one day. From measurements per server, Little's Law and the limits of the database, calculate what is needed.

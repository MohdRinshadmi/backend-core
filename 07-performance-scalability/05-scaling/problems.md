# Scaling Up and Out — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. From one to a million
Draw the architecture for 100, 10,000, 100,000 and 1,000,000 users per day. State at each step which limit forced the change, with numbers.

## 2. Autoscaler against a peak
Extend the simulation: traffic rises tenfold within one minute. Compare CPU target, scheduled scaling and a larger reserve: refused requests and cost.

## 3. WebSockets on three servers
A chat whose participants are connected to different servers. Messages must reach all, including during a deployment.

**Hint:** pub/sub between the servers, and reconnecting with jitter, or everyone comes back in the same second.

## 4. The bill
Calculate the monthly cost of your project at 10 times and at 100 times the traffic. Which position grows fastest?

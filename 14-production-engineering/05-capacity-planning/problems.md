# Capacity Planning — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Find the bottleneck
Build a service with a database pool of 5 and a CPU step, and load test it. Show which saturates first, then change the pool size and find the new limit.

**Hint:** watch pool wait time and event loop delay (Module 12, Topic 10) next to throughput.

## 2. A capacity dashboard
For each limit (instances, DB CPU, DB connections, disk, quotas), show current peak, limit, growth rate and months until full.

## 3. Many servers
Extend part 2 to M/M/c: c servers sharing one queue. Show that 10 servers at 90% wait far less than one server at 90%.

## 4. Seasonality
Fit a forecast with weekly and yearly seasonality to two years of daily data, and compare its prediction of next December's peak with a plain trend.

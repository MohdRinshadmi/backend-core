# Resources and Autoscaling — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. See throttling for real
Run a Node service in Docker with `--cpus 1` and `--cpus 4`. Load it with autocannon and compare p99. Read `/sys/fs/cgroup/cpu.stat` inside the container before and after.

**Hint:** `nr_throttled` and `throttled_usec`.

## 2. Right-size a real service
Collect a week of CPU and memory use per pod. Propose requests and limits, and calculate the cost difference.

## 3. Find the heap limit
Start a Node container with `--memory 256m` and no flag. Print `v8.getHeapStatistics().heap_size_limit` and `process.constrainedMemory()`. Repeat with different Node versions. Does the default follow the container limit?

## 4. Scale before the spike
Your traffic doubles every weekday at 9:00. Design scaling that is ready at 8:55, using a scheduled scale-up plus the HPA. How do the two interact?

**Hint:** KEDA has a cron scaler.

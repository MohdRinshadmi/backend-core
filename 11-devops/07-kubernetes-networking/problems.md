# Kubernetes Networking — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. See the imbalance
In a kind cluster, deploy a gRPC server with 3 replicas and a client that sends 100 requests per second over one channel. Scale to 6 and graph requests per pod. Fix it in two different ways.

## 2. Count DNS queries
Run `tcpdump` (or CoreDNS logs) while a pod calls an external API in a loop, with and without a trailing dot and with a keep-alive agent. Compare the counts.

## 3. Default deny
Introduce default-deny policies in a namespace with five services, without an outage. How do you find out which connections exist today?

**Hint:** Cilium's Hubble or flow logs show real traffic. Start in audit mode if your CNI has one.

## 4. From Ingress to Gateway API
Rewrite an Ingress with three hosts, TLS and a canary split as Gateway API resources. What becomes possible that was not before?

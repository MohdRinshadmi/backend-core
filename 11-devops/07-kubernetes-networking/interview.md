# Kubernetes Networking — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why should you not call pods by IP?
2. What is a ClusterIP Service?
3. What does an Ingress do?

## Intermediate

4. How does kube-proxy balance traffic, and what does that mean for keep-alive?
5. What is a headless Service for?
6. How does a short name like `payments.billing` get resolved?

## Advanced

7. Why can DNS become a bottleneck in a cluster, and what do you do?
8. How do NetworkPolicies work, and what is the most common mistake?
9. When would you introduce a service mesh?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Pod IPs change with every recreation, and there are several pods per app. Services give a stable name and choose a ready pod.

**2.** A stable virtual IP and DNS name inside the cluster, forwarded to ready pods that match its selector.

**3.** It routes external HTTP traffic by host and path to Services, behind one load balancer, and usually terminates TLS.

**4.** Per connection: it picks a pod when a connection opens. Keep-alive, HTTP/2 and gRPC send all requests of a connection to that pod, so new pods may get nothing.

**5.** DNS returns the individual pod IPs: for client-side balancing and for StatefulSets that need to address specific pods.

**6.** Through the search domains in resolv.conf: it has fewer dots than ndots, so `payments.billing.<ns>.svc.cluster.local` is tried, then `payments.billing.svc.cluster.local`, which exists.

**7.** ndots:5 makes external names cost several lookups each, and Node does not cache DNS. Reuse connections, use trailing dots or lower ndots, and scale or cache CoreDNS (NodeLocal DNSCache).

**8.** Once a policy selects a pod for a direction, all traffic not allowed is denied. The common mistake is an egress policy without DNS.

**9.** When many services need per-request balancing, mTLS, retries and uniform metrics, and the team can operate it. Not for a handful of services.

</details>

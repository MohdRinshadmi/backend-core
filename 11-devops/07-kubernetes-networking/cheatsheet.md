# Kubernetes Networking — Cheat Sheet

```bash
kubectl get svc,endpoints api                 # does the Service have pods?
kubectl exec -it api-x -- nslookup payments.billing
kubectl exec -it api-x -- cat /etc/resolv.conf
kubectl exec -it api-x -- curl -sv http://payments.billing/health
kubectl run tmp --rm -it --image=nicolaka/netshoot -- bash   # a debug pod with every tool
kubectl port-forward svc/api 8080:80
kubectl get ingress,networkpolicy -A
```

```yaml
# Default deny for a namespace, then allow DNS for everyone
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-dns }
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
    - to: [{ namespaceSelector: {}, podSelector: { matchLabels: { k8s-app: kube-dns } } }]
      ports: [{ port: 53, protocol: UDP }, { port: 53, protocol: TCP }]
```

```ts
// Reuse outgoing connections: fewer DNS lookups, fewer TLS handshakes
import { Agent, setGlobalDispatcher } from "undici";
setGlobalDispatcher(new Agent({ keepAliveTimeout: 30_000, connections: 50 }));
```

| Name | Resolves to |
|---|---|
| `api` | Service in the same namespace |
| `api.billing` | Service in namespace billing |
| `api.billing.svc.cluster.local.` | fully qualified, one try |
| `api-0.api.db.svc.cluster.local` | one StatefulSet pod via headless Service |

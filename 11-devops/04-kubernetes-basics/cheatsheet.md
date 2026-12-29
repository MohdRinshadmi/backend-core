# Kubernetes Basics — Cheat Sheet

```bash
kubectl apply -f k8s/                     # send desired state (idempotent)
kubectl get pods -o wide                  # status, node, IP
kubectl get deploy,rs,svc,endpoints       # the chain
kubectl describe pod api-7f9c-x2kq        # events: why Pending, why restarting
kubectl logs api-7f9c-x2kq --previous     # logs of the crashed container
kubectl logs -l app=api --tail 50         # all pods with a label
kubectl get events --sort-by .lastTimestamp
kubectl exec -it api-7f9c-x2kq -- sh
kubectl port-forward svc/api 8080:80      # reach a Service from the laptop
kubectl scale deploy api --replicas 5     # (better: change the YAML)
kubectl delete pod api-7f9c-x2kq          # the ReplicaSet makes a new one
kubectl explain deployment.spec.strategy  # built-in docs for every field
```

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: api }
spec:
  replicas: 3
  selector: { matchLabels: { app: api } }
  template:
    metadata: { labels: { app: api } }
    spec:
      containers:
        - name: api
          image: ghcr.io/acme/api:3f9c2a1
          resources: { requests: { cpu: 500m, memory: 256Mi } }
---
apiVersion: v1
kind: Service
metadata: { name: api }
spec:
  selector: { app: api }
  ports: [{ port: 80, targetPort: 3000 }]
```

| Status | First look |
|---|---|
| Pending | `describe` → Events |
| ImagePullBackOff | image name, registry secret |
| CrashLoopBackOff | `logs --previous` |
| no traffic | `get endpoints` |

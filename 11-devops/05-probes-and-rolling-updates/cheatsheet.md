# Probes and Rolling Updates — Cheat Sheet

```yaml
spec:
  replicas: 4
  minReadySeconds: 10
  progressDeadlineSeconds: 300
  strategy:
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }
  template:
    spec:
      terminationGracePeriodSeconds: 45
      containers:
        - name: api
          startupProbe:   { httpGet: { path: /health/live,  port: 3000 }, periodSeconds: 2, failureThreshold: 30 }
          readinessProbe: { httpGet: { path: /health/ready, port: 3000 }, periodSeconds: 5, failureThreshold: 2 }
          livenessProbe:  { httpGet: { path: /health/live,  port: 3000 }, periodSeconds: 10, timeoutSeconds: 3, failureThreshold: 3 }
          lifecycle:
            preStop: { sleep: { seconds: 10 } }
```

```ts
process.on("SIGTERM", () => {
  shuttingDown = true;                       // readiness → 503
  server.close(() => process.exit(0));
  server.closeIdleConnections();
  setTimeout(() => process.exit(1), 25_000).unref();
});
```

```bash
kubectl rollout status deploy/api --timeout 5m
kubectl rollout undo deploy/api
kubectl rollout history deploy/api
kubectl get pods                            # RESTARTS column
kubectl describe pod api-x | grep -A5 "Last State"
```

| Probe | Checks | Fails → |
|---|---|---|
| startup | started? | killed if never |
| readiness | can serve now? | out of endpoints |
| liveness | process stuck? | restarted |

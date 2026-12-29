# Resources and Autoscaling — Cheat Sheet

```yaml
resources:
  requests: { cpu: 500m, memory: 512Mi }
  limits:   { memory: 512Mi }               # no CPU limit for a latency-sensitive API
env:
  - { name: NODE_OPTIONS, value: "--max-old-space-size=384" }
```

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 30
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
  behavior:
    scaleDown: { stabilizationWindowSeconds: 300 }
    scaleUp:   { policies: [{ type: Percent, value: 100, periodSeconds: 30 }] }
```

```bash
kubectl top pods                              # current use (metrics-server)
kubectl get hpa -w                            # current/target, replicas
kubectl describe hpa api                      # why it scaled
kubectl describe pod api-x | grep -A3 "Last State"   # OOMKilled?
```

```promql
rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])
```

| Class | Rule | Evicted |
|---|---|---|
| Guaranteed | requests = limits (all) | last |
| Burstable | some set | middle |
| BestEffort | none | first |

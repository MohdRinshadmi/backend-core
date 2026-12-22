# Scaling Up and Out — Cheat Sheet

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 3
  maxReplicas: 20
  metrics: [{ type: Resource, resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } } }]
  behavior: { scaleDown: { stabilizationWindowSeconds: 300 } }   # down slowly
```

```
needed      = ceil(current × measured / target)
instances   = ceil(peak requests/s ÷ requests/s per instance ÷ 0.6) + 1
connections = instances × pool size  <  max_connections − reserve
```

**Checklist for a second instance:** sessions outside · files outside · rate limits shared · schedules run once · pool small enough · `/ready` route · graceful shutdown

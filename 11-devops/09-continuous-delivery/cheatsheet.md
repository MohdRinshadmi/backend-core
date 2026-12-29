# Continuous Delivery — Cheat Sheet

```
k8s/
  base/            deployment.yaml  service.yaml  kustomization.yaml
  overlays/
    staging/       kustomization.yaml  (replicas: 2, host: staging.example.com)
    production/    kustomization.yaml  (replicas: 6, host: example.com)
```

```yaml
# overlays/production/kustomization.yaml
resources: [../../base]
images:
  - name: ghcr.io/acme/api
    digest: sha256:cdd8f0b01f...          # CI updates this line, by pull request
replicas:
  - { name: api, count: 6 }
configMapGenerator:
  - name: api-config                      # becomes api-config-<hash>: a change rolls out
    literals: [LOG_LEVEL=info]
```

```bash
kubectl apply -k k8s/overlays/staging     # or: Argo CD / Flux syncs it
kubectl kustomize k8s/overlays/production # render, review the result
helm upgrade --install api ./chart -f values-prod.yaml --atomic   # Helm: roll back on failure
kubectl argo rollouts get rollout api --watch
argocd app diff api-production            # git vs live
```

| Strategy | Exposure | Rollback | Extra capacity |
|---|---|---|---|
| rolling | grows with time | redeploy | maxSurge |
| blue-green | everyone | instant | 2× |
| canary | a few % | automatic | small |
| feature flag | chosen users | a switch | none |

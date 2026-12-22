# Secrets Management — Cheat Sheet

```ts
class Secret {
  #v: string;
  constructor(v: string) { this.#v = v; }
  reveal() { return this.#v; }
  toString() { return "[secret]"; }
  toJSON() { return "[secret]"; }
  [Symbol.for("nodejs.util.inspect.custom")]() { return "[secret]"; }
}
```

```bash
gitleaks git .                         # scan the history
gitleaks git --pre-commit --staged .   # before the commit
node --env-file=.env server.js         # .env without a package
openssl rand -base64 32                # a new key
```

```dockerfile
# not ARG, not ENV
RUN --mount=type=secret,id=npm_token NPM_TOKEN=$(cat /run/secrets/npm_token) npm ci
```

```yaml
# GitHub Actions: identity instead of a stored cloud key
permissions: { id-token: write, contents: read }
steps:
  - uses: aws-actions/configure-aws-credentials@<commit-sha>
    with: { role-to-assume: arn:aws:iam::123456789012:role/deploy, aws-region: eu-central-1 }
```

| Secret | Suggested lifetime |
|---|---|
| Cloud access | Minutes to hours, through a role |
| Database login | Hours, or 90 days with rotation |
| Signing key | 90 days, with an overlap |
| API key of a partner | One year, with a reminder |

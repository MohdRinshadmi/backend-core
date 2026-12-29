# Docker Compose — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. The ten-minute onboarding
Take a real project with a long setup README. Turn it into `git clone && docker compose up`, including database seed data, so that a newcomer has a working system in under ten minutes.

## 2. Integration tests in CI
Run your API's integration tests in CI against Postgres and Redis started by Compose. Make it fast: cached images, `--wait`, parallel test databases.

**Hint:** one database per test worker, created from a template database.

## 3. Production parity
List every way your Compose setup differs from production (TLS, secrets, limits, networks, replicas, versions). Which differences have caused bugs, and which can you remove?

## 4. Zero-downtime on one host
Deploy a new version of a Compose service without dropping requests, using a reverse proxy (Traefik or Caddy) and two instances.

**Hint:** start the new instance, wait for health, let the proxy switch, then stop the old one.

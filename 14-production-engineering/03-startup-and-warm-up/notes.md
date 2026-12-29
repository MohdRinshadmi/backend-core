# Startup and Warm-up — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Every deploy, scale-up and recovery is a fleet-wide startup. Make arriving instances safe for themselves and for their dependencies.

## Rules
(max pods + surge) × pool ≤ DB limit − reserved · listen early, ready late · startup probe for slow starters · preload the hot set · slow start in the load balancer · backoff with full jitter · migrations once, before the rollout · start without optional dependencies

## Numbers from the script
- Pool 10 × 20 pods = limit; rollout refuses 50, autoscale max refuses 200.
- Early ready: about 11 of 40 requests failed. Gated: 0.
- Cold cache: 83 misses in 200 requests. Preloaded: 25.
- Fixed retries: database still down after 120 s. Jitter: all 50 in 18 s.

## What trips people up
- Pools sized for steady state.
- Liveness probes that kill slow starters.
- Migrations in startup.
- Synchronized retries.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)

# Rate Limiting — Cheat Sheet

```lua
-- token bucket in Redis. KEYS[1], ARGV: capacity, rate per second, cost
local t = redis.call('TIME'); local now = t[1] + t[2] / 1e6
local b = redis.call('HMGET', KEYS[1], 'tokens', 'at')
local tokens = math.min(tonumber(ARGV[1]), (tonumber(b[1]) or tonumber(ARGV[1])) + (now - (tonumber(b[2]) or now)) * tonumber(ARGV[2]))
local ok = tokens >= tonumber(ARGV[3])
if ok then tokens = tokens - tonumber(ARGV[3]) end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'at', now)
redis.call('EXPIRE', KEYS[1], math.ceil(tonumber(ARGV[1]) / tonumber(ARGV[2])) + 1)
return { ok and 1 or 0, tostring(tokens) }
```

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
location /api/ { limit_req zone=api burst=20 nodelay; limit_req_status 429; }
```

| Action | Starting value |
|---|---|
| API per user | 10/s, burst 50 |
| Login per account | 5 failures in 15 min |
| Password reset | 3 per hour |
| Expensive report | 5 per hour |

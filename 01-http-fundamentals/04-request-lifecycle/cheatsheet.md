# HTTP Request Lifecycle — Cheat Sheet

```bash
curl -o /dev/null -s -w 'dns %{time_namelookup} tcp %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total}\n' URL
nslookup example.com            # DNS only
curl -v --connect-timeout 3 --max-time 10 URL
```

| curl value | Subtract | Gives |
|---|---|---|
| `time_connect` | `time_namelookup` | TCP handshake |
| `time_appconnect` | `time_connect` | TLS handshake |
| `time_starttransfer` | `time_appconnect` | Round trip + server work |
| `time_total` | `time_starttransfer` | Download |

| Big number | Try |
|---|---|
| DNS | Longer TTL, faster resolver |
| TCP, TLS | CDN, keep-alive, TLS 1.3 |
| TTFB | Profile the app and its queries |
| Download | Compression, pagination |

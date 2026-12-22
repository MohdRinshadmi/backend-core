# Same-Origin Policy and CORS — Cheat Sheet

```ts
const allowed = new Set(["https://app.example"]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (origin && allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");       // only if cookies are needed
  }
  if (req.method === "OPTIONS" && req.headers["access-control-request-method"]) {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE");
    res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    res.setHeader("Access-Control-Max-Age", "600");
    return res.writeHead(204).end();
  }
  next();   // only now the login
});
```

```bash
# play the preflight
curl -i -X OPTIONS https://api.example/orders \
  -H 'Origin: https://app.example' \
  -H 'Access-Control-Request-Method: DELETE' \
  -H 'Access-Control-Request-Headers: authorization'

# does it accept just anyone?
curl -sI https://api.example/me -H 'Origin: https://evil.example' | grep -i access-control
```

| Message in the console | Cause |
|---|---|
| No 'Access-Control-Allow-Origin' header | Origin not on the list, or an error answer without headers |
| must not be the wildcard '*' | Cookies and `*` together |
| Request header field x is not allowed | Missing in `Allow-Headers` |
| Response to preflight … does not have HTTP ok status | The login check stands before CORS |

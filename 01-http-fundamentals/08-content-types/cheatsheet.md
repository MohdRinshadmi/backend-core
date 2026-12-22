# Content Types — Cheat Sheet

```bash
curl -d 'a=1&b=2' URL                       # application/x-www-form-urlencoded
curl --json '{"a":1}' URL                   # application/json (curl 7.82+)
curl -F title=Hi -F photo=@cat.jpg URL      # multipart/form-data
curl --data-binary @file -H 'Content-Type: application/octet-stream' URL
```

```ts
// browser or Node client
fetch(url, { method: "POST", body: JSON.stringify(x), headers: { "Content-Type": "application/json" } });
fetch(url, { method: "POST", body: new URLSearchParams({ a: "1" }) });   // header set for you
fetch(url, { method: "POST", body: formData });                          // header + boundary set for you
```

| Problem | Code |
|---|---|
| Unsupported type | 415 |
| Too big | 413 |
| Cannot parse | 400 |
| Parsed, invalid | 422 |

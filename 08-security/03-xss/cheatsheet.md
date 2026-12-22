# Cross-Site Scripting (XSS) — Cheat Sheet

```ts
// text and attributes (always with quotes)
const esc = (s: unknown) => String(s).replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// links
function safeUrl(input: string) {
  try {
    const u = new URL(input, "https://shop.example");
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.href : "#";
  } catch { return "#"; }
}

// data in a script
const forScript = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

// in the browser
el.textContent = name;                       // not innerHTML
el.innerHTML = DOMPurify.sanitize(comment);  // only if HTML is wanted
```

| Try in every field | Finds |
|---|---|
| `<b>bold</b>` | Is it displayed in bold? Then it is a hole |
| `"><img src=x onerror=alert(1)>` | Attributes |
| `javascript:alert(1)` | Links |
| `</script><script>alert(1)</script>` | Data in scripts |
| `${7*7}` `{{7*7}}` | Templates that evaluate input |

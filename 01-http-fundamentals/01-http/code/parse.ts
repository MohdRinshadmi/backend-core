/**
 * Parse a raw HTTP/1.1 request string into its parts.
 * Run: npx tsx parse.ts
 */
export function parseRequest(raw: string) {
  const [head, body = ""] = raw.split("\r\n\r\n");
  const [requestLine, ...headerLines] = head.split("\r\n");
  const [method, path, version] = requestLine.split(" ");

  const headers = Object.fromEntries(
    headerLines
      .filter(Boolean)
      .map((line) => {
        const i = line.indexOf(":");
        return [line.slice(0, i).toLowerCase(), line.slice(i + 1).trim()];
      })
  );

  return { method, path, version, headers, body };
}

// Demo
const example =
  "POST /users?active=true HTTP/1.1\r\n" +
  "Host: api.example.com\r\n" +
  "Content-Type: application/json\r\n" +
  "Authorization: Bearer abc123\r\n" +
  "\r\n" +
  '{"name":"Ada"}';

console.log(JSON.stringify(parseRequest(example), null, 2));

/**
 * HTTP clients: high-level (fetch) and low-level (raw TCP socket).
 * Run: npx tsx client.ts
 */
import net from "node:net";

// 1) High-level client with fetch (Node 18+)
async function fetchDemo() {
  const res = await fetch("https://api.github.com/zen");
  console.log("[fetch] status:", res.status);
  console.log("[fetch] content-type:", res.headers.get("content-type"));
  console.log("[fetch] body:", await res.text());
}

// 2) fetch with a 500ms timeout via AbortController
async function timeoutDemo() {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 500);
  try {
    const res = await fetch("https://httpbin.org/delay/3", { signal: ac.signal });
    console.log("[timeout] got", res.status);
  } catch {
    console.log("[timeout] aborted after 500ms (as expected)");
  } finally {
    clearTimeout(t);
  }
}

// 3) Low-level client: talk HTTP/1.1 over a raw TCP socket (no http/fetch)
function rawSocketDemo(): Promise<void> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "example.com", port: 80 }, () => {
      socket.write(
        "GET / HTTP/1.1\r\n" +
          "Host: example.com\r\n" +
          "Connection: close\r\n" +
          "\r\n"
      );
    });

    let raw = "";
    socket.on("data", (chunk) => (raw += chunk.toString()));
    socket.on("end", () => {
      const [head] = raw.split("\r\n\r\n");
      const statusLine = head.split("\r\n")[0];
      console.log("[raw] status line:", statusLine);
      console.log("[raw] first 120 bytes of head:\n", head.slice(0, 120));
      resolve();
    });
  });
}

await fetchDemo();
await timeoutDemo();
await rawSocketDemo();

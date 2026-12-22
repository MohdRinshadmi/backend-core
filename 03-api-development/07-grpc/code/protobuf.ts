/**
 * Encode and decode Protobuf messages by hand to see why they are small and how they evolve.
 * Run: npx tsx 03-api-development/07-grpc/code/protobuf.ts
 */
import assert from "node:assert/strict";

// varint: 7 bits per byte; the top bit means "more follows"
function varint(n: number): number[] {
  const out: number[] = [];
  while (n > 127) { out.push((n % 128) | 128); n = Math.floor(n / 128); }
  return [...out, n];
}
const VARINT = 0, BYTES = 2;
const tag = (field: number, wire: number) => varint((field << 3) | wire);
const str = (field: number, s: string) => { const b = [...Buffer.from(s)]; return [...tag(field, BYTES), ...varint(b.length), ...b]; };
const int = (field: number, n: number) => (n === 0 ? [] : [...tag(field, VARINT), ...varint(n)]); // defaults are not sent

function decode(buf: Uint8Array): Map<number, number | Buffer> {
  let i = 0;
  const read = () => { let n = 0, m = 1, b: number; do { b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128); return n; };
  const out = new Map<number, number | Buffer>();
  while (i < buf.length) {
    const t = read();
    if ((t & 7) === VARINT) out.set(t >> 3, read());
    else if ((t & 7) === BYTES) { const len = read(); out.set(t >> 3, Buffer.from(buf.slice(i, i + len))); i += len; }
    else throw new Error("wire type not supported here");
  }
  return out;
}

const order = { id: "a1", total: 4999 };
const proto = Uint8Array.from([...str(1, order.id), ...int(2, order.total)]);
const json = Buffer.from(JSON.stringify(order));
console.log("json    ", json.length, "bytes:", json.toString());
console.log("protobuf", proto.length, "bytes:", Buffer.from(proto).toString("hex").replace(/../g, "$& "));
assert.equal(proto.length, 7);
assert.equal(json.length, 24);

const msg = decode(proto);
assert.equal(String(msg.get(1)), "a1");
assert.equal(msg.get(2), 4999);

// A newer sender adds field 9. An old reader still finds what it knows.
const newer = decode(Uint8Array.from([...proto, ...str(9, "gift note")]));
assert.equal(newer.get(2), 4999);
// Zero is indistinguishable from "not set" on the wire
assert.equal(decode(Uint8Array.from(int(2, 0))).has(2), false);
console.log("unknown fields are skipped; zero is not transmitted");

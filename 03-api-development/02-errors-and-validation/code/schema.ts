/**
 * A tiny Zod-like schema validator with inferred types and problem+json errors.
 * Run: npx tsx 03-api-development/02-errors-and-validation/code/schema.ts
 */
import assert from "node:assert/strict";

type Issue = { path: string; code: string; message: string };
type Schema<T> = (value: unknown, path: string, issues: Issue[]) => T;
type Infer<S> = S extends Schema<infer T> ? T : never;

const issue = (issues: Issue[], path: string, code: string, message: string): any => {
  issues.push({ path: path || "(root)", code, message });
};

const string = (o: { min?: number; max: number; pattern?: RegExp }): Schema<string> => (v, path, issues) => {
  if (typeof v !== "string") return issue(issues, path, "invalid_type", "must be a string");
  if (v.length < (o.min ?? 0)) return issue(issues, path, "too_short", `must have at least ${o.min} characters`);
  if (v.length > o.max) return issue(issues, path, "too_long", `must have at most ${o.max} characters`);
  if (o.pattern && !o.pattern.test(v)) return issue(issues, path, "invalid_format", "has the wrong format");
  return v;
};
const integer = (min: number, max: number): Schema<number> => (v, path, issues) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max
    ? (v as number) : issue(issues, path, "invalid_integer", `must be an integer from ${min} to ${max}`);
const array = <T>(item: Schema<T>, max: number): Schema<T[]> => (v, path, issues) => {
  if (!Array.isArray(v)) return issue(issues, path, "invalid_type", "must be an array");
  if (v.length > max) return issue(issues, path, "too_many", `must have at most ${max} items`); // checked before the loop
  return v.map((x, i) => item(x, `${path}[${i}]`, issues));
};
const object = <S extends Record<string, Schema<any>>>(shape: S): Schema<{ [K in keyof S]: Infer<S[K]> }> =>
  (v, path, issues) => {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return issue(issues, path, "invalid_type", "must be an object");
    for (const k of Object.keys(v)) if (!Object.hasOwn(shape, k)) issue(issues, path ? `${path}.${k}` : k, "unknown_field", "is not allowed");
    return Object.fromEntries(Object.entries(shape).map(([k, s]) => [k, s((v as any)[k], path ? `${path}.${k}` : k, issues)])) as any;
  };

class ValidationError extends Error { constructor(public issues: Issue[]) { super("validation failed"); } }
function parse<T>(schema: Schema<T>, value: unknown): T {
  const issues: Issue[] = [];
  const out = schema(value, "", issues);
  if (issues.length) throw new ValidationError(issues);
  return out;
}
const problem = (e: ValidationError, requestId: string) => ({
  type: "https://api.example.com/errors/validation", title: "Validation failed", status: 422, request_id: requestId, errors: e.issues,
});

const CreateOrder = object({
  email: string({ max: 254, pattern: /^[^@\s]+@[^@\s]+$/ }),
  items: array(object({ sku: string({ min: 1, max: 40 }), qty: integer(1, 1000) }), 100),
});
type CreateOrder = Infer<typeof CreateOrder>; // { email: string; items: { sku: string; qty: number }[] }

const order: CreateOrder = parse(CreateOrder, { email: "ada@x.io", items: [{ sku: "A1", qty: 2 }] });
assert.equal(order.items[0].qty, 2);
try {
  parse(CreateOrder, { email: "nope", items: [{ sku: "", qty: 0 }], is_admin: true });
  assert.fail("should have thrown");
} catch (e) {
  assert.ok(e instanceof ValidationError);
  assert.deepEqual(e.issues.map((i) => i.path).sort(), ["email", "is_admin", "items[0].qty", "items[0].sku"]);
  console.log(JSON.stringify(problem(e, "req_81f"), null, 2));
}

import assert from "assert";
import http from "http";
import { AddressInfo } from "net";
import { createJsonValidationMiddleware, s, SchemaValidator } from "../src";

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    failed++;
    console.log(`[FAIL] ${name}: ${(err as Error).message}`);
  }
}

function postJson(
  port: number,
  body: string
): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: "/orders",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body)
        }
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({
            status: res.statusCode || 0,
            json: JSON.parse(text) as Record<string, unknown>
          });
        });
      }
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

async function main(): Promise<void> {
  const validator = new SchemaValidator();

  await test("validates fluent builder object, formats, and uniqueItems", () => {
    const schema = s.object(
      {
        id: s.string({ format: "uuid" }),
        email: s.string({ format: "email" }),
        createdOn: s.string({ format: "iso-date" }),
        homepage: s.string({ format: "uri" }),
        tags: s.array(s.string({ minLength: 2 }), { minItems: 1, uniqueItems: true })
      },
      { required: ["id", "email", "createdOn"], additionalProperties: false }
    );

    const ok = validator.validate(schema, {
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "piotr@example.com",
      createdOn: "2021-06-15",
      homepage: "https://example.com/docs",
      tags: ["api", "schema"]
    });
    assert.strictEqual(ok.valid, true);

    const bad = validator.validate(schema, {
      id: "not-a-uuid",
      email: "bad-email",
      createdOn: "2021-02-30",
      tags: ["dup", "dup"]
    });
    assert.strictEqual(bad.valid, false);
    assert.strictEqual(bad.errors.length, 4);
  });

  await test("validates enum, const, oneOf, pattern, and integer edge cases", () => {
    const schema = s.object({
      version: s.const(2),
      role: s.enum(["viewer", "editor", "admin"]),
      code: s.string({ pattern: "^[A-Z]{3}-[0-9]{2}$" }),
      count: s.integer({ minimum: 1, maximum: 100 }),
      target: s.oneOf([s.string({ format: "email" }), s.integer({ minimum: 1 })])
    });

    assert.strictEqual(
      validator.validate(schema, {
        version: 2,
        role: "admin",
        code: "ABC-42",
        count: 10,
        target: 7
      }).valid,
      true
    );

    const fail = validator.validate(schema, {
      version: 1,
      role: "guest",
      code: "abc-1",
      count: 3.5,
      target: false
    });
    assert.strictEqual(fail.valid, false);
    assert.strictEqual(fail.errors.length, 5);
  });

  await test("escapes RFC 6901 JSON Pointer segments with ~ and /", () => {
    const schema = s.object(
      { "a/b~c": s.integer() },
      { required: ["a/b~c"] }
    );
    const res = validator.validate(schema, {});
    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors[0].path, "/a~1b~0c");
  });

  await test("supports custom format registration", () => {
    const custom = new SchemaValidator();
    custom.addFormat("pl-nip", (v) => /^\d{10}$/.test(v));
    assert.strictEqual(custom.validate(s.string({ format: "pl-nip" }), "1234567890").valid, true);
    assert.strictEqual(custom.validate(s.string({ format: "pl-nip" }), "123").valid, false);
  });

  await test("HTTP middleware validates requests, rejects malformed/empty/oversized payloads", async () => {
    const orderSchema = s.object(
      {
        sku: s.string({ minLength: 3 }),
        qty: s.integer({ minimum: 1 })
      },
      { required: ["sku", "qty"], additionalProperties: false }
    );

    const middleware = createJsonValidationMiddleware(
      orderSchema,
      (_req, res, body) => {
        res.statusCode = 201;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ accepted: true, body }));
      },
      { maxBodyBytes: 128 }
    );

    const server = http.createServer(middleware);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    try {
      const ok = await postJson(port, JSON.stringify({ sku: "BOOK-1", qty: 2 }));
      assert.strictEqual(ok.status, 201);
      assert.strictEqual(ok.json.accepted, true);

      const badSchema = await postJson(port, JSON.stringify({ sku: "A", qty: 0 }));
      assert.strictEqual(badSchema.status, 400);
      assert.strictEqual(badSchema.json.error, "validation_failed");

      const empty = await postJson(port, "");
      assert.strictEqual(empty.status, 400);
      assert.strictEqual(empty.json.error, "empty_body");

      const tooLarge = await postJson(port, JSON.stringify({ sku: "X".repeat(200), qty: 1 }));
      assert.strictEqual(tooLarge.status, 413);
      assert.strictEqual(tooLarge.json.error, "payload_too_large");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

# ts-json-schema-validator

Zero-dependency JSON Schema (Draft-07 subset) runtime validator, fluent schema builder, and Node.js `http` request validation middleware written in TypeScript 4.2.

## Supported Draft-07 Keywords

- **Types**: `string`, `number`, `integer`, `boolean`, `object`, `array`, `null` (single or union arrays).
- **Strings**: `minLength`, `maxLength`, `pattern`, `format` (`email`, `uuid`, `iso-date`, `uri`, plus custom formats via `addFormat`).
- **Numbers**: `minimum`, `maximum`.
- **Objects**: `required`, `properties`, `additionalProperties` (boolean or sub-schema).
- **Arrays**: `items`, `minItems`, `maxItems`, `uniqueItems`.
- **Combinators & Constants**: `enum`, `const`, `oneOf`.
- **Error Paths**: RFC 6901 JSON Pointer (`/items/0/a~1b`).

## Example

```ts
import { createJsonValidationMiddleware, s, SchemaValidator } from "./src";

const orderSchema = s.object(
  {
    sku: s.string({ minLength: 3 }),
    qty: s.integer({ minimum: 1 })
  },
  { required: ["sku", "qty"], additionalProperties: false }
);

const validator = new SchemaValidator();
const result = validator.validate(orderSchema, { sku: "BOOK-1", qty: 2 });

const handler = createJsonValidationMiddleware(orderSchema, (req, res, body) => {
  res.statusCode = 201;
  res.end(JSON.stringify({ accepted: true, body }));
});
```

## Build & Test

```bash
npm install
npm test
```

With Docker:

```bash
docker build -t ts-json-schema-validator .
docker run --rm ts-json-schema-validator
```

## License

MIT (c) 2021 Piotr Szewczyk

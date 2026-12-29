// Test helper: the app, with every response compared to docs/openapi.yaml.
// A test file that imports it fails on a response the description does not have.
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import express from "express";
import { afterEach, expect } from "vitest";
import { app as realApp } from "../app.ts";
import { documentObject, operations, type Schema } from "./openapi-document.ts";

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);

const described = operations().map((operation) => ({
  ...operation,
  pattern: new RegExp(`^${operation.path.replace(/\{[^}]+\}/g, "[^/]+")}/?$`),
}));

const { schemas } = documentObject["components"] as {
  schemas: { Error: Schema; ValidationError: Schema };
};

let violations: string[] = [];
const observed = new Set<string>();

// Names every field of `body` that `schema` describes.
function fieldsOf(schema: Schema, body: unknown, prefix: string): string[] {
  if (Array.isArray(body)) {
    const { items } = schema;
    return items === undefined
      ? []
      : body.flatMap((entry) => fieldsOf(items, entry, `${prefix}[]`));
  }
  if (typeof body !== "object" || body === null) {
    return [];
  }
  return Object.entries(schema.properties ?? {}).flatMap(([name, child]) => {
    if (!(name in body)) {
      return [];
    }
    const field = `${prefix}.${name}`;
    const value = (body as Record<string, unknown>)[name];
    return [field, ...fieldsOf(child, value, field)];
  });
}

function describedFields(schema: Schema, prefix: string): string[] {
  if (schema.items !== undefined) {
    return describedFields(schema.items, `${prefix}[]`);
  }
  return Object.entries(schema.properties ?? {}).flatMap(([name, child]) => [
    `${prefix}.${name}`,
    ...describedFields(child, `${prefix}.${name}`),
  ]);
}

// The responses that the introduction of the description gives for all
// endpoints, so no operation repeats them.
function isCommon(path: string, status: number, body: unknown): boolean {
  const { message, errors } = (body ?? {}) as {
    message?: unknown;
    errors?: object;
  };
  if (status === 400) {
    return (
      ajv.validate(schemas.ValidationError, body) &&
      Object.keys(errors ?? {}).join() === "body"
    );
  }
  const expected =
    [413, 415, 500].includes(status) ||
    (status === 404 && message === "Route not found") ||
    (status === 401 && /^\/media(\/|$)/.test(path));
  return expected && ajv.validate(schemas.Error, body);
}

function check(
  method: string,
  path: string,
  status: number,
  text: string,
): void {
  // The documentation routes are not part of the description.
  if (path === "/docs" || path.startsWith("/docs/")) {
    return;
  }
  let body: unknown;
  try {
    body = text === "" ? undefined : JSON.parse(text);
  } catch {
    // Throwing here would turn the response into a 500 and hide the cause.
    violations.push(`${method} ${path} ${status}: the body is not JSON`);
    return;
  }
  const operation = described.find(
    (entry) => entry.method === method && entry.pattern.test(path),
  );
  if (operation === undefined) {
    // Under /media a request without a session gets 401 before the route.
    if (!isCommon(path, status, body)) {
      violations.push(`${method} ${path}: the endpoint is not described`);
    }
    return;
  }

  const name = `${method} ${operation.path} ${status}`;
  const response = operation.responses[String(status)];
  if (response === undefined) {
    // A described endpoint answers 401 and 404 only where it says so.
    const common = status !== 401 && status !== 404;
    if (!common || !isCommon(path, status, body)) {
      violations.push(`${name}: the status is not described`);
    }
    return;
  }
  observed.add(name);

  const schema = response.content?.["application/json"]?.schema;
  if (schema === undefined) {
    if (body !== undefined) {
      violations.push(`${name}: the description has no body`);
    }
    return;
  }
  if (!ajv.validate(schema, body)) {
    violations.push(`${name}: ${ajv.errorsText()}`);
    return;
  }
  for (const field of fieldsOf(schema, body, name)) {
    observed.add(field);
  }
}

// Described statuses and response fields that no request has returned yet.
export function notReturned(): string[] {
  return described
    .flatMap((operation) =>
      Object.entries(operation.responses).flatMap(([status, response]) => {
        const name = `${operation.method} ${operation.path} ${status}`;
        const schema = response.content?.["application/json"]?.schema;
        return schema === undefined
          ? [name]
          : [name, ...describedFields(schema, name)];
      }),
    )
    .filter((entry) => !observed.has(entry));
}

export const app = express();

app.use((req, res, next) => {
  const path = req.originalUrl.split("?")[0] ?? "";
  const end = res.end.bind(res) as (...args: unknown[]) => typeof res;
  res.end = ((...args: unknown[]) => {
    const [chunk] = args;
    const text =
      typeof chunk === "string" || Buffer.isBuffer(chunk) ? String(chunk) : "";
    check(req.method, path, res.statusCode, text);
    return end(...args);
  }) as typeof res.end;
  next();
});
app.use(realApp);

afterEach(() => {
  const found = violations;
  violations = [];
  expect(found, "responses that differ from docs/openapi.yaml").toEqual([]);
});

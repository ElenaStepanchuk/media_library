// Test helper: reads docs/openapi.yaml and resolves its operations.
import { readFileSync } from "node:fs";
import { parse } from "yaml";

export type Schema = {
  type?: string | string[];
  properties?: Record<string, Schema>;
  items?: Schema;
};

type Response = {
  content?: { "application/json"?: { schema: Schema } };
};

export type Operation = {
  method: string;
  path: string;
  responses: Record<string, Response>;
};

const METHODS = ["get", "put", "post", "patch", "delete"];

export const documentObject = parse(
  readFileSync(new URL("../../docs/openapi.yaml", import.meta.url), "utf8"),
) as Record<string, unknown>;

function lookUp(ref: string): unknown {
  let value: unknown = documentObject;
  for (const key of ref.replace("#/", "").split("/")) {
    value = (value as Record<string, unknown> | undefined)?.[key];
  }
  if (value === undefined) {
    throw new Error(`Unknown reference in docs/openapi.yaml: ${ref}`);
  }
  return value;
}

function dereference(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(dereference);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const { $ref, ...rest } = value as Record<string, unknown>;
  const own = Object.fromEntries(
    Object.entries(rest).map(([key, child]) => [key, dereference(child)]),
  );
  return typeof $ref === "string"
    ? { ...(dereference(lookUp($ref)) as object), ...own }
    : own;
}

export function operations(): Operation[] {
  const paths = dereference(documentObject["paths"]) as Record<
    string,
    Record<string, Pick<Operation, "responses">>
  >;
  return Object.entries(paths).flatMap(([path, item]) =>
    Object.entries(item)
      .filter(([method]) => METHODS.includes(method))
      .map(([method, operation]) => ({
        method: method.toUpperCase(),
        path,
        responses: operation.responses,
      })),
  );
}

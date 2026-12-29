import { Validator } from "@seriousme/openapi-schema-validator";
import { describe, expect, it } from "vitest";
import { documentObject, operations } from "./openapi-document.ts";

describe("docs/openapi.yaml", () => {
  it("is a valid OpenAPI document", async () => {
    const result = await new Validator().validate(
      structuredClone(documentObject),
    );

    expect(result.errors).toBeUndefined();
    expect(result.valid).toBe(true);
  });

  // Swagger UI puts an example into the field and sends it.
  it("does not filter the list unless the reader asks to", () => {
    const paths = documentObject["paths"] as {
      "/media": {
        get: { parameters: { name: string; example?: unknown }[] };
      };
    };
    const { parameters } = paths["/media"].get;

    const status = parameters.find(({ name }) => name === "status");

    expect(status).toBeDefined();
    expect(status).not.toHaveProperty("example");
  });

  it("describes exactly the existing endpoints", () => {
    const described = operations().map(
      ({ method, path }) => `${method} ${path}`,
    );

    expect(described.sort()).toEqual(
      [
        "POST /auth/register",
        "POST /auth/login",
        "POST /auth/logout",
        "GET /auth/me",
        "GET /media",
        "POST /media",
        "GET /media/{id}",
        "PATCH /media/{id}",
        "DELETE /media/{id}",
      ].sort(),
    );
  });
});

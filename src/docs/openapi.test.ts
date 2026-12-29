import { Validator } from "@seriousme/openapi-schema-validator";
import { describe, expect, it } from "vitest";
import { MediaType } from "../../generated/prisma/enums.ts";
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
  it.each(["status", "type"])("does not send %s unless asked to", (filter) => {
    const paths = documentObject["paths"] as {
      "/media": {
        get: { parameters: { name: string; example?: unknown }[] };
      };
    };
    const { parameters } = paths["/media"].get;

    const parameter = parameters.find(({ name }) => name === filter);

    expect(parameter).toBeDefined();
    expect(parameter).not.toHaveProperty("example");
  });

  it("allows the type filter in any letter case", () => {
    const paths = documentObject["paths"] as {
      "/media": {
        get: { parameters: { name: string; schema: { pattern?: string } }[] };
      };
    };
    const { parameters } = paths["/media"].get;
    const type = parameters.find(({ name }) => name === "type");
    const pattern = new RegExp(type?.schema.pattern ?? "(?!)");

    for (const value of Object.values(MediaType)) {
      expect(value).toMatch(pattern);
      expect(value.toUpperCase()).toMatch(pattern);
    }
    expect("music").not.toMatch(pattern);
    expect("book,movie").not.toMatch(pattern);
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

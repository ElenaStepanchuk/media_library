import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../app.ts";
import { logger } from "../logger.ts";
import { serveFile } from "./docs.controller.ts";

vi.mock("node:fs/promises", { spy: true });

afterEach(() => {
  vi.mocked(readFile).mockReset();
  vi.restoreAllMocks();
});

describe("serving an asset", () => {
  it("works when a parent folder starts with a dot", async () => {
    const root = await mkdtemp(join(tmpdir(), "docs-"));
    await mkdir(join(root, ".hidden"));
    await writeFile(join(root, ".hidden", "file.css"), "body {}");
    const server = express().get(
      "/file",
      serveFile(join(root, ".hidden", "file.css")),
    );

    const res = await request(server).get("/file");
    await rm(root, { recursive: true });

    expect(res.status).toBe(200);
  });
});

describe("GET /docs", () => {
  it("shows the Swagger UI page without a session", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain("/docs/assets/swagger-ui-bundle.js");
    expect(res.text).not.toContain("http");
  });

  it.each(["swagger-ui.css", "swagger-ui-bundle.js", "init.js"])(
    "serves %s itself",
    async (file) => {
      const res = await request(app).get(`/docs/assets/${file}`);

      expect(res.status).toBe(200);
    },
  );
});

describe("GET /docs/openapi.yaml", () => {
  it("returns the file of the repository without a session", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.text).toBe(await readFile("docs/openapi.yaml", "utf8"));
  });
});

describe.each(["/docs", "/docs/openapi.yaml"])("GET %s", (path) => {
  it.each([
    ["cannot be read", () => Promise.reject(new Error("EACCES"))],
    ["is not YAML", () => Promise.resolve("openapi: [")],
    ["is not a description", () => Promise.resolve("paths: {}")],
  ])("logs why when the description %s", async (_case, read) => {
    vi.mocked(readFile).mockImplementation(read);
    const log = vi.spyOn(logger, "error");

    await request(app).get(path);

    expect(log).toHaveBeenCalledWith(
      { err: expect.any(Error) as unknown },
      "The API description cannot be served",
    );
  });

  it("returns 404 when the description is missing", async () => {
    vi.mocked(readFile).mockRejectedValue(new Error("ENOENT"));

    const res = await request(app).get(path);

    expect(res.status).toBe(404);
  });

  it.each([
    ["empty", ""],
    ["not YAML", "openapi: ["],
    ["without openapi", "paths: {}"],
    ["without paths", "openapi: 3.1.0"],
  ])("returns 404 when the description is %s", async (_case, text) => {
    vi.mocked(readFile).mockResolvedValue(text);

    const res = await request(app).get(path);

    expect(res.status).toBe(404);
  });
});

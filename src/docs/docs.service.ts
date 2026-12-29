import { readFile } from "node:fs/promises";
import createError from "http-errors";
import { parse } from "yaml";
import { logger } from "../logger.ts";

const DOCUMENT_URL = new URL("../../docs/openapi.yaml", import.meta.url);

// Only tells a description from a broken file. `npm test` checks the rest.
function isDescription(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "openapi" in value &&
    typeof value.openapi === "string" &&
    "paths" in value &&
    typeof value.paths === "object" &&
    value.paths !== null
  );
}

// Read on every request, so that a removed or broken file is noticed.
export async function readDocument(): Promise<string> {
  try {
    const text = await readFile(DOCUMENT_URL, "utf8");
    if (!isDescription(parse(text))) {
      throw new Error("The file has no `openapi` or `paths`");
    }
    return text;
  } catch (err) {
    // The client gets the same answer for every reason, so the log keeps it.
    logger.error({ err }, "The API description cannot be served");
    throw createError(404, "Route not found");
  }
}

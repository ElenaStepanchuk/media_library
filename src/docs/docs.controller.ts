import { createRequire } from "node:module";
import { basename, dirname } from "node:path";
import type { Request, Response } from "express";
import * as docsService from "./docs.service.ts";

const require = createRequire(import.meta.url);

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>mediateka-api documentation</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/docs/assets/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/assets/swagger-ui-bundle.js"></script>
    <script src="/docs/assets/init.js"></script>
  </body>
</html>
`;

// Without `validatorUrl: null` the page calls validator.swagger.io.
const INIT_SCRIPT = `SwaggerUIBundle({
  url: "/docs/openapi.yaml",
  dom_id: "#swagger-ui",
  validatorUrl: null,
});
`;

export async function page(_req: Request, res: Response): Promise<void> {
  await docsService.readDocument();
  res.type("html").send(PAGE);
}

export async function document(_req: Request, res: Response): Promise<void> {
  const text = await docsService.readDocument();
  res.type("text/yaml; charset=utf-8").send(text);
}

export function initScript(_req: Request, res: Response): void {
  res.type("js").send(INIT_SCRIPT);
}

// With `root`, a parent folder that starts with a dot does not hide the file.
export function serveFile(path: string) {
  return (_req: Request, res: Response): void => {
    res.sendFile(basename(path), { root: dirname(path) });
  };
}

// Only the listed files of the package are served.
export function asset(file: "swagger-ui.css" | "swagger-ui-bundle.js") {
  return serveFile(require.resolve(`swagger-ui-dist/${file}`));
}

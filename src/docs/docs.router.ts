import { Router } from "express";
import { asset, document, initScript, page } from "./docs.controller.ts";

export const docsRouter = Router();

docsRouter.get("/", page);
docsRouter.get("/openapi.yaml", document);
docsRouter.get("/assets/swagger-ui.css", asset("swagger-ui.css"));
docsRouter.get("/assets/swagger-ui-bundle.js", asset("swagger-ui-bundle.js"));
docsRouter.get("/assets/init.js", initScript);

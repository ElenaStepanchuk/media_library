# mediateka-api

REST API for a personal list of books, movies, series and games. A learning project, no frontend. Node 24+, Express 5, Prisma 7 on SQLite, Zod 4.

## Docs

- `PRD.md`: product and business rules. Read it before changing behaviour, an endpoint, a validation schema or the data model, and before proposing a feature.
- `ROADMAP.md`: planned tasks in priority order. Read it when picking the next task or before proposing a feature. Mark a task `in progress` when you take it, and `done` in the commit with its code.
- `specs/`: one specification per feature. Read the feature's spec before building, changing or reviewing that feature.
- `docs/openapi.yaml`: the description of routes, status codes and response shapes. A change to an endpoint updates the description in the same change.

## Public API

Routes, status codes and response shapes are frozen. Get the user's approval before changing any of them.

## Reuse before writing new

Layering: `*.router.ts` → `validate` / `authenticate` → `*.controller.ts` → `*.service.ts` → Prisma. Controllers handle HTTP, services hold the logic and queries.

Helpers:

- `validate({ body, query, params })` in `src/middleware/validate.ts`: all request input goes through it. The parsed body lands in `req.body`, parsed query and params in `res.locals`.
- `authenticate`, `getAuthUser(res)` in `src/middleware/authenticate.ts`: protect a route, get the current user.
- `readSessionToken`, `setSessionCookie`, `clearSessionCookie` in the same file: all session cookie access.
- `hashToken` in `src/helpers/hash-token.ts`: hashing session tokens.
- `applyCompletionRule` in `src/media/completion-rule.ts`: every write of `status`, `rating` or `completedAt` by the API goes through it.
- `env` (`src/config/env.ts`), `prisma` (`src/db/prisma.ts`), `logger` (`src/logger.ts`): the only instances. Add a new environment variable to the schema in `env.ts` and to `.env.example`.

Schemas, extend these:

- `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, plus the module-local `titleSchema`.
- `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema`, plus the module-local `emailSchema`.

Body schemas use `z.strictObject`. Input types come from `z.infer`.

Errors: throw `createError(status, message)` from `http-errors`, or a `ZodError` for a field rule (see `completion-rule.ts`). `src/middleware/error-handler.ts` builds every error response.

## Checks

A change is done when all four pass. Run them one at a time.

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
```

For one test file: `npm test -- src/media/completion-rule.test.ts`.

## Traps

- `npm run db:reset` wipes `dev.db`. `npm run format` rewrites files. Ask before running either.
- `npm test` deletes `test.db` and applies the migrations to it. The test files share that database, so `fileParallelism: false` in `vitest.config.ts` stays.
- Node runs the TypeScript sources directly: relative imports end in `.ts`, type imports use `import type`, and syntax must be erasable (no `enum`, no constructor parameter properties).
- The Prisma client is generated into `generated/prisma/` (ignored by git). `npm run setup` generates it.
- SQLite enforces no enum values, rating range or title length. Only the Zod schemas do.
- Every `MediaItem` query filters by `userId`. Another user's item answers 404, the same as a missing one.
- `PATCH /media/:id` writes `status`, `rating` and `completedAt` from a previously read row, even for a title-only change. Concurrent updates can overwrite each other.
- `listMediaQuerySchema` is not strict: unknown query parameters are silently ignored.

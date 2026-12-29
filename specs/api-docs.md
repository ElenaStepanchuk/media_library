# API documentation

Specification of the ROADMAP.md task "API documentation". Business rules live in `PRD.md`; this file says what the documentation must do with them.

## Goal

A person who uses the API through an HTTP client can read what every endpoint accepts and returns, and try it from a browser, without reading the source code. The description stays true as the API changes.

## Done when

### Access

- `GET /docs` shows a Swagger UI page.
- `GET /docs/openapi.yaml` returns the OpenAPI description, the same content as `docs/openapi.yaml` in the repository.
- Both are open without logging in, in every environment, production included.
- The page works without internet access and loads nothing from a CDN or another external host. The app serves the styles and scripts of the page itself, under `/docs/assets/`, open like the page.

### Trying requests

- "Try it out" is enabled for every endpoint, in every environment.
- After a successful login or registration from the page, requests to protected endpoints succeed without copying the session token by hand. This holds over HTTPS and locally. In production the session cookie is HTTPS-only and stays so: keeping a session over plain HTTP there is not supported.
- Requests sent from the page are real and change the stored data.
- The page offers ready-made example values. The login example is the demo user from `README.md`, which works where the demo data is loaded. The `status` filter of the list has no example: the page would send it and hide items.

### Content of the description

- It is a valid OpenAPI document.
- It covers all 9 existing endpoints: register, log in, log out and current user under `/auth`; create, list, read, change and delete under `/media`. The documentation routes under `/docs` are not part of it.
- Each endpoint lists its parameters, request fields with their limits, successful response, and the errors specific to it (400, 401, 404, 409 where they apply) with the shape of the body.
- Business rules that field schemas cannot show are explained in text, for example the completion rules.
- Errors common to all endpoints (500, request body too large, unknown route) are described once, in the introduction.
- All texts are in English.

### Staying up to date

- `npm test` fails when the description is not a valid OpenAPI document.
- `npm test` fails when the endpoints in the description differ from the 9 listed above.
- `npm test` fails when, in a tested scenario, the API answers with a status or body shape that the description does not have.
- `npm test` fails when the description of an endpoint has a status or field that the API does not return in any tested scenario.
- `CLAUDE.md` has a rule: a change to an endpoint updates the description in the same change.

### Project documents

- `README.md` says where to open the documentation.
- `PRD.md` lists API documentation under "Features" instead of "Planned".

## Edge cases

- When the description file is missing or broken, `/docs` and `/docs/openapi.yaml` answer 404 Not Found. Broken means it cannot be read as a description: it is empty, is not YAML, or has no `openapi` or `paths`.
- A protected endpoint tried without a session: the page shows the 401 response.
- Log out without a session succeeds, and the description says so.
- Another user's item is described as not found (404), the same as a missing one.
- Delete tried from the page removes the item for good.
- The description explains these completion rules:
  - a rating is allowed only for a `completed` item;
  - the completion date is set automatically and the user cannot set it;
  - while an item stays `completed`, its rating can be changed but not removed;
  - leaving `completed` erases the rating and the date.
- Behaviour that `PRD.md` has not confirmed as a rule is described as the API behaves now, without presenting it as a guarantee:
  - only the first 72 bytes of a password are used;
  - registration with a taken email answers 409, which reveals that the account exists;
  - the list ignores unknown query parameters.
- The automatic checks have known gaps: they miss outdated explanation text, and behaviour or a new route that no test exercises. The rule in `CLAUDE.md` covers these.

## Out of scope

- Sorting by rating and filtering by type (separate ROADMAP.md tasks).
- Any change to existing routes, statuses, response shapes or business rules. Odd behaviour found while writing the description is reported to the owner and left as it is. One exception, approved by the owner: a path with broken percent encoding answers 400 instead of 500.
- Answers to the open questions in `PRD.md`.
- Generated client libraries and a Postman collection.
- API versioning.
- Password protection of the documentation, or a setting that turns it off.
- A custom design of the Swagger UI page.
- CORS and access to the API from other sites.
- Publishing the documentation on external hosting.

## Decisions

The owner's answers to the four questions this task left open. Two of them change the API and are not implemented yet: until then the code and the description keep the current behaviour.

- Password length: a password has at most 72 bytes in UTF-8, because only those are used. Registration with a longer one answers 400. Login is not limited. Not implemented yet.
- Taken email: registration must not reveal whether an email has an account. How registration answers instead is not designed yet and needs its own specification. Not implemented yet.
- Unknown query parameters: the list keeps ignoring them.
- Session length: a session lasts 7 days and is not extended by use.

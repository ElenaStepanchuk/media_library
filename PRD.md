# mediateka-api: product requirements

## Product

A REST API that keeps a personal list of books, movies, series and games. It serves a single kind of user: a person tracking their own list through `curl` or another HTTP client. There is no frontend.

It is a learning project. All data is fictional.

## Features

- Accounts: register, log in, log out, read the current user.
- Media items: create, list, read, change, delete.
- List: filter by status and type, sort by rating, paginate.
- API documentation: an OpenAPI description in `docs/openapi.yaml` and a Swagger UI page. A change to an endpoint updates the description together with the code.

## Business rules

### Accounts and sessions

- Email is unique and case-insensitive. It is stored in lower case.
- A password has at least 8 characters.
- A password has at most 72 bytes in UTF-8, because only those are used. Registration with a longer one is an error. Login is not limited. Not implemented yet.
- A failed login gives the same answer for an unknown email and a wrong password.
- Registration with a taken email is rejected.
- Registration must not reveal whether an email has an account. Not implemented yet: a taken email answers 409. How registration answers instead is not designed.
- Registering or logging in starts a session that lasts 7 days and is not extended by use.
- Logging out ends the current session only, and succeeds without a session.

### Ownership

- Every user sees and changes only their own items. There are no other roles.
- Another user's item is reported as not found.

### Media items

- An item has a title (1 to 100 characters, surrounding spaces removed), a type (`book`, `movie`, `series`, `game`) and a status (`planned`, `in_progress`, `completed`).
- A new item is `planned` unless another status is given.
- Duplicates are allowed.
- The type can be changed at any time.
- Any status can change to any other.

### Completion

- Only a `completed` item has a rating and a completion date.
- A rating is a whole number from 1 to 5 and is optional. Sending one for an item that is not `completed` is an error.
- The completion date is set automatically when an item becomes `completed`. The user cannot set it.
- While an item stays `completed`, its date is kept and its rating can be changed but not removed.
- Leaving `completed` permanently erases the rating and the date. This is intentional.

### List

- Newest items come first, unless the list is sorted by rating.
- Sorting by rating goes from the highest or from the lowest, from the highest if not said.
- Items without a rating stay in the sorted list and come after all rated items, in both directions.
- Items with the same rating, and items without one, come newest first. If they were created at the same time, the one added later comes first.
- An invalid, empty or repeated value of a sort parameter is an error.
- Filtering by type takes one type. The letter case of its value does not matter. An invalid, empty or repeated value is an error.
- A page has 20 items by default and at most 100.
- Unknown query parameters are ignored.

## Constraints

- The public API (routes and response formats) changes only with the owner's approval.

## Open questions

Asked, not decided yet:

- Does the list need filtering beyond status and type, search by title, or sort orders beyond newest first and rating?
- Are password change, account deletion or a login attempt limit needed?

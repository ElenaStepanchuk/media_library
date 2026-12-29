# Filter the list by type

Specification of the ROADMAP.md task "filter the list by type". Business rules live in `PRD.md`; this file says what the filter adds to the list.

## Goal

A person can see only the media items of one type, such as only books.

## Done when

- `type` on the list returns only the items of that type. It takes one value: `book`, `movie`, `series` or `game`.
- Letter case in the value of `type` does not matter: `type=Movie` and `type=MOVIE` work as `type=movie`.
- A request without `type` returns items of every type, as before.
- `type` combines with `status`: a returned item matches both.
- `type` combines with `sort` and `order`: the matching items are sorted by the rules in `PRD.md`.
- Pages, `totalItems` and `totalPages` count only the matching items.
- An unknown value, an empty value (`type=`) or `type` sent more than once answers 400.
- The description in `docs/openapi.yaml` covers the filter.

## Edge cases

- No matching items: 200 with an empty list.
- Several types in one value, such as `type=book,movie`, is an unknown value: 400.
- `type` sent twice with the same value answers 400.
- A value with surrounding spaces, such as `type=%20movie`, is an unknown value: 400.
- Letter case is ignored for the Latin letters `A` to `Z` only. A look-alike character, such as the Kelvin sign in `type=boo%E2%84%AA`, makes an unknown value: 400.
- A misspelled parameter name, such as `tipe=movie`, stays ignored.

## Out of scope

- Several types in one request.
- Search by title.
- Filtering by rating value.
- New sort orders.
- A count of items per type.
- Rejecting unknown query parameter names.
- Changes to the data model, and new types.
- Changing how `status`, `sort` and `order` treat letter case.

## Public API change

Approved by the owner: the list gains the `type` parameter, and a request such as `type=music`, ignored with 200 before, answers 400.

## Open questions

None.

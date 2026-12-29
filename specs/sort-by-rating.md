# Sort the list by rating

Specification of the ROADMAP.md task "sort the list by rating". Business rules live in `PRD.md`; this file says what sorting adds to the list.

## Goal

A person can see their media items ordered by rating, to find the best and the worst of what they have completed.

## Done when

- `sort=rating` on the list sorts it by rating. `order=desc` gives highest first (5 to 1), `order=asc` lowest first (1 to 5).
- `sort=rating` without `order` means `order=desc`.
- A request without `sort` lists newest items first, as before.
- Items without a rating stay in the sorted list and come after all rated items, in both directions.
- Items with the same rating come newest first by creation date, in both directions. The same holds among items without a rating.
- An invalid `sort` or `order` value answers 400. An empty value, such as `sort=` or `order=`, is invalid.
- `sort` or `order` sent more than once answers 400.
- Among items with the same rating and the same creation time, the one added later comes first.
- The description in `docs/openapi.yaml` covers the sort, as `PRD.md` requires for a change to an endpoint.

## Edge cases

- Items without a rating are all `planned` and `in_progress` items, and `completed` items that were not rated.
- Rating sort with `status=planned` or `status=in_progress` answers 200 with the items newest first.
- Rating sort with `status=completed` lists rated items in the requested direction, then unrated ones.
- A valid `order` without `sort=rating` is ignored: the list comes newest first.
- Unknown query parameter names stay ignored, so a misspelled parameter name is not an error. Only an invalid value is.

## Out of scope

- Filtering by type (a separate ROADMAP.md task).
- Sorting by other fields, such as title or completion date.
- Choosing a direction for the default newest-first list.
- Filtering by rating value, such as "only 4 and 5".
- Rejecting unknown query parameters.
- Changes to the data model or to the rating rules.

## Open questions

None.

# Spec 32: Reviews Data

- **Status:** Done
- **Created:** 2026-12-07
- **Completed:** 2026-12-07
- **Depends on:** 03-backend-api-client.md, 05-student-api-proxy.md, 07-route-protection.md, 09-query-provider.md, 15-student-access-guard.md

> **Later changes (2026-12-08):** the public list is no longer cached.
> `getReviews()` was replaced by `getReviewsPage(page)` (read per request,
> rendered in `<Suspense>`), and `/reviews` is paginated, 10 a page, now that
> `GET /reviews/` returns DRF's page-number envelope. Where this spec says
> otherwise, CLAUDE.md › Architecture › Reviews is current.

## Summary
The data layer for reviews, with no pages yet. It adds the cached server
read of the public review list, the browser query for the student's own
review, the review paths in the student API proxy, and `/review` as a
protected student route. Specs 33–36 then build the public list, the review
form and the dashboard card on top of it. Each of those can then focus on UI
and doesn't need to re-derive the backend contract.

## User stories
- As a guest, I want approved reviews to load quickly, from a cached server
  read, so that the home page and `/reviews` (spec 33) stay static and fast.
- As a student, I want my own review, approved or not, fetched safely through
  the app (my token never reaches the browser) so that I can see, edit and
  delete it (specs 34–36).
- As a student without a review, I want "no review yet" treated as a normal
  state, not an error, so that I'm invited to write one instead of seeing an
  error panel.
- As a guest following a "Write a review" link, I want to be sent to log in
  and then brought back so that I can write my review after signing in.

## Scope
- **Public list, `lib/reviews.ts` (server-only):**
  - `getReviews()` is the one way to read `GET /reviews/`, in public mode
    (no cookies), `"use cache"` + `cacheLife("hours")`, built like
    `getSubjects()`.
  - A Zod check of the response: an array of `{ id, rating, comment,
    reviewer_name, created_at }`. `rating` is a whole number from 1 to 5.
    `created_at` is a valid ISO 8601 UTC instant (see Time handling).
  - The exported `PublicReview` type.
  - On any failure (HTTP, network, invalid response) it throws "Couldn't
    fetch reviews from API_BASE_URL. Is the backend running?" with the
    `ApiError` (or Zod error) as `cause`. It never returns an error value,
    which would be cached for the whole cache life.
  - An empty array is a valid result. It never throws for "no reviews yet",
    unlike subjects, so it never fails the build.
- **Own review, `lib/my-review.ts` (Client Components only):**
  - `myReviewQueryKey` (`["review", "me"]`) and `myReviewQueryOptions()`,
    fetching `GET /api/student/reviews/me` through `studentFetch`.
  - A Zod check of `{ id, rating, comment, approved, created_at,
    updated_at }`, with the same `rating` and timestamp rules as above. A
    failed check throws a `StudentApiError` (`invalid_response`, generic
    message), like the schedule query.
  - The exported `MyReview` type. The query's data is `MyReview | null`.
  - A 404 resolves `null` (no review yet), never an error and never retried.
    Every other failure throws as usual: 401 goes through `studentFetch`'s
    session end, and 403 is a `StudentApiError` that callers pass to
    `studentAccessFallback()`.
  - Shared query defaults (spec 09): `staleTime` 30 s, retry rule, no
    override.
  - An exported `REVIEW_EXISTS_MESSAGE` ("You have already written a
    review."), which spec 34 checks with `hasErrorMessage()`.
- **Student API proxy (`app/api/student/[...path]/route.ts`):**
  - `/api/student/reviews`: POST only. GET isn't forwarded, because the
    public list is read on the server.
  - `/api/student/reviews/me`: GET, PATCH, DELETE. `me` is a literal segment,
    not an id.
  - Every other method on those paths returns 405 with that path's `Allow`
    header (`POST`, or `GET, PATCH, DELETE`), without calling the backend.
    Paths like `/api/student/reviews/5` or `/api/student/reviews/me/x` return
    404. The existing Origin, JSON body, header stripping, error mapping and
    `Cache-Control: no-store` rules apply unchanged.
- **Route protection (`proxy.ts`):** `/review` is added to the student routes
  and matched on whole segments. `/review`, `/review/new` and `/review/edit`
  send guests to `/login?next=<path + query>`. The public `/reviews` and
  anything under it stay public.
- **CLAUDE.md:** Architecture › Reviews, the Student API proxy table and the
  Auth flow already describe this. Correct them wherever the implementation
  differs, and set the roadmap row's status as `/verify-spec` does.

## Out of scope
- The public `/reviews` page, the home page's latest-reviews section,
  `ReviewList`, `ReviewCard`, `ReviewsErrorBoundary`, nav and footer links,
  sitemap and `publicPageMetadata()` entries, and the `/review/` disallow in
  `robots.ts`: spec 33.
- `/review/new`, `ReviewForm`, its Zod schema, `POST` handling, the
  existing-review state and the dashboard's `OwnReviewCard`: spec 34.
- `/review/edit`, PATCH handling and the card's Edit link: spec 35.
- The delete dialog and `DELETE` handling: spec 36.
- Any page, route or visible UI. Any mutation hook or cache write after a
  mutation (each UI spec owns its own).
- Average rating, review count or pagination: the backend provides none.
- Any change to the time zone helpers beyond the timestamp check described in
  Time handling.

## Routes and pages
No pages. Route-level changes:
- `/review` and everything under it: student only. Guests are redirected to
  `/login?next=…`. No page exists yet, so a logged-in student gets the app's
  not-found page until spec 34.
- `/reviews`: unchanged, public (no page until spec 33).
- `/api/student/reviews` (POST) and `/api/student/reviews/me` (GET, PATCH,
  DELETE): student API proxy paths.

## Backend contract
From CLAUDE.md › Backend API › Reviews and Access rules:

- **`GET /reviews/`** (public, no token): approved reviews only, newest
  first. Each has `id`, `rating` (1–5), `comment` (plain text, line breaks
  kept), `reviewer_name` (e.g. "Ali K.", or "Student") and `created_at` (ISO
  8601 UTC). No pagination, average or count. The student's own unapproved
  review never appears in it.
- **`POST /reviews/`** (student): body `{ rating, comment }`. A second POST
  returns 400 `{"non_field_errors": ["You have already written a review."]}`.
  Field errors use `{field: [msgs]}` (for example a whitespace-only `comment`).
- **`GET /reviews/me/`** (student): `id`, `rating`, `comment`, `approved`
  (read-only), `created_at` and `updated_at`. Returns 404 while the student
  has no review.
- **`PATCH /reviews/me/`** (student): `rating` and/or `comment`. A change
  sets `approved` back to false. Returns 404 with no review (it never
  creates one). `PUT` exists on the backend but isn't forwarded: edits use
  PATCH only.
- **`DELETE /reviews/me/`** (student): 204, or 404 with no review.
- **401** without a token, or with a rejected one. **403** for a logged-in
  user with no Student profile (admin accounts), on `POST /reviews/` and
  `/reviews/me/`.

## Behavior
- **`getReviews()`:** prerender-safe (no cookies). A successful result,
  including `[]`, is cached for the cache life. A newly approved review can
  take up to that long to appear, which is accepted. On failure it throws, and
  callers (spec 33) catch the error with a `catchError` boundary, never
  `try/catch`.
- **`myReviewQueryOptions()`:**
  - Loading: standard query loading. No review: `data === null`.
  - Review present: `data` is the parsed `MyReview` (`approved` true or false).
  - 401: `studentFetch` ends the session and the query stays loading until
    the redirect to `/login?expired=1&next=…`, with no error flash.
  - 403: the query errors with status 403, which isn't retried (shared rule).
  - 5xx or network errors: retried at most twice, then a `StudentApiError`
    with a safe message.
  - Malformed body (for example `rating: 7`): the query errors with the
    generic message instead of crashing a render.
  - Logging out clears the query cache (existing behaviour), so another
    student never sees the previous student's review.
- **Proxy paths:** as in Scope. A POST or PATCH without a matching `Origin`
  gets 403, and a non-JSON body gets 400, before any backend call.
- **Route protection:** as in Scope. A logged-in user on `/review/…` isn't
  redirected.
- **Cache invalidation:** none here. This spec only exports the key that
  specs 34–36 write to and refetch.
- **Validation:** response checks only. The form's input schema is spec 34's.

## Time handling
- `created_at` (both endpoints) and `updated_at` (`/reviews/me/`) are ISO
  8601 UTC instants with arbitrary minutes and seconds. They're checked as
  valid UTC timestamps, not through `parseStartsAt()`, which accepts only
  full hours (see Conflicts).
- No local-time conversion here. Spec 33 shows the public `created_at` as
  month and year, formatted on the server in UTC.

## UI notes
Not applicable: no visible UI. No tutor name or photo is involved.

## Acceptance criteria
- [x] With reviews approved in the Django admin, `getReviews()` returns them
  newest first with the five documented fields (checked from a temporary
  server component or the build log, then removed) _(verified in code — check in browser)_
- [x] With no approved reviews, `getReviews()` returns `[]` and `npm run
  build` still succeeds _(verified in code — check in browser)_
- [x] With Django stopped, `getReviews()` throws "Couldn't fetch reviews from
  API_BASE_URL. Is the backend running?" _(verified in code — check in browser)_
- [x] A student's unapproved review isn't in `getReviews()`'s result _(verified in code — check in browser)_
- [x] Logged in as a student with no review, `GET /api/student/reviews/me`
  returns 404 and `myReviewQueryOptions()` resolves `null` with no retry (one
  request in the network tab) _(verified in code — check in browser)_
- [x] Logged in as a student with a review, the query resolves it with
  `approved` matching the admin _(verified in code — check in browser)_
- [x] Logged in as an admin account, `GET /api/student/reviews/me` returns
  403 and the query errors with status 403, not retried _(verified in code — check in browser)_
- [x] With a forged `access` cookie that Django rejects, the query ends on
  `/login?expired=1&next=…` with no error flash _(verified in code — check in browser)_
- [x] `GET /api/student/reviews` returns 405 with `Allow: POST`, with no
  backend call _(verified in code — check in browser)_
- [x] `PUT /api/student/reviews/me` returns 405 with `Allow: GET, PATCH,
  DELETE` _(verified in code — check in browser)_
- [x] `/api/student/reviews/5` and `/api/student/reviews/me/extra` return
  404 with no backend call _(verified in code — check in browser)_
- [x] A POST to `/api/student/reviews` from another origin returns 403 _(verified in code — check in browser)_
- [x] `POST /api/student/reviews` with a valid body creates a review, and a
  second POST returns 400 with `non_field_errors` "You have already written a
  review." _(verified in code — check in browser)_
- [x] `PATCH /api/student/reviews/me` that changes the comment returns the
  review with `approved: false` _(verified in code — check in browser)_
- [x] `DELETE /api/student/reviews/me` returns 204, and a second DELETE
  returns 404 _(verified in code — check in browser)_
- [x] As a guest, `/review/new` redirects to `/login?next=%2Freview%2Fnew` _(verified in code — check in browser)_
- [x] As a guest, `/reviews` isn't redirected _(verified in code — check in browser)_
- [x] As a logged-in student, `/review/new` isn't redirected (not-found until
  spec 34) _(verified in code — check in browser)_
- [x] CLAUDE.md Architecture › Reviews, the proxy table and the Auth flow
  match the implementation
- [x] `npx tsc --noEmit` passes
- [x] `npm run lint` passes
- [x] `npm run build` passes

## Conflicts
- **`parseStartsAt()` is full-hour only:** `lib/time-zone.ts`'s parser
  rejects timestamps that aren't on a full hour, so it can't check
  `created_at` / `updated_at`. This spec needs a plain "valid ISO 8601 UTC
  instant" check (in the review modules, or a small `lib/time-zone.ts`
  addition decided in planning). It must not loosen `parseStartsAt()`, which
  bookings depend on.
- **Robots gap until spec 33:** `/review` becomes a student route here, but
  `robots.ts` only gets `/review/` (with the trailing slash) in spec 33, per
  the roadmap. No `/review` page exists until spec 34, so nothing is exposed
  in the meantime. The `robots.ts` comment ("Student routes (proxy.ts)") is
  briefly inaccurate until then.
- **CLAUDE.md already documents this spec:** the proxy table, Auth flow step
  3 and Architecture › Reviews describe the review paths and `/review` as if
  they already exist. This spec makes them true. It doesn't add a new
  section.
- **No browser-visible UI:** as with spec 22, most criteria are checked in
  the network tab, with direct requests, or in code until specs 33–34 add
  pages.

## Open questions
None.

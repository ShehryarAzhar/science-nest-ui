# Spec 34: Write Review

- **Status:** Done
- **Created:** 2026-12-07
- **Completed:** 2026-12-07
- **Depends on:** 04-drf-error-handling.md, 21-student-dashboard.md, 32-reviews-data.md

## Summary
A student can write their one review of the Science Nest service: a 1–5
star rating and a comment, on `/review/new`, sent to `POST /reviews/`. The
dashboard gets an `OwnReviewCard` under the schedule. With no review it
invites the student to write one. With a review it shows the review and
whether it's waiting for approval or published. A student who already has a
review and follows a public "Write a review" link sees that review instead
of an error.

## User stories
- As a student, I want to rate the service and say how my lessons are going
  so that other students can judge Science Nest.
- As a student, I want to know my review only appears after the tutor
  approves it so that I'm not surprised when it isn't public straight away.
- As a student, I want to see on my dashboard whether my review is waiting
  for approval or published so that I know where it stands.
- As a student with no review yet, I want a clear prompt on my dashboard so
  that I know I can write one.
- As a student who already wrote a review, I want "Write a review" to show
  it rather than an error so that I understand I can only write one.
- As a guest following "Write a review" from `/reviews`, I want to log in or
  register and come back to the form so that I can finish writing.
- As someone logged in with an admin account, I want a friendly message
  rather than an error.

## Scope
- **Route `/review/new`** (student). `proxy.ts` already protects `/review`
  (spec 32) and `robots.ts` already disallows `/review/` (spec 33). A static
  shell like `/trial-lesson/new`: the page `h1` "Write a review", a back link
  to the dashboard, and the content loaded in the browser.
- **Access handling:** the page watches `myReviewQueryOptions()` (spec 32),
  in the `BookingShell` style. Its 403 renders `studentAccessFallback()`'s
  state in place of the whole page. A 401 follows `studentFetch`'s session
  end.
- **The page decides from the own-review query:**
  - Loading: a static block (no pulse or spinner).
  - Other failure (not 401 or 403): the `SubjectsPanel` error with Try again
    → `refetch()`.
  - `null` (no review): `ReviewForm`.
  - A review: the existing-review state. A short status heading ("You've
    already written a review.") and the line "Each student can write one
    review of Science Nest.", then `OwnReviewCard` showing the review and
    its status, then a primary "Go to dashboard" link. No form.
- **`ReviewForm`** (`app/review/review-form.tsx`, react-hook-form +
  `reviewFormSchema` in `app/review/schema.ts`, field names `rating` and
  `comment` as the backend's). Built so spec 35 can reuse it for editing,
  but this spec only covers creating:
  - **Rating:** a star radio group, required, labelled "Rating". Five
    radios named "1 star" … "5 stars". Arrow keys move and select, as in a
    native radio group. Stars up to the chosen one are filled primary, the
    rest outline muted-foreground. A visible "n of 5" beside the stars
    ("No rating yet", or empty, before a choice). On error the group is
    focused through its tab stop.
  - **Comment:** a textarea, required, labelled "Your review", line breaks
    kept. A live "n / 1000" counter below it, counted after trimming, like
    the backend. Zod: trimmed, at least 1 character ("Write a few words
    about your lessons." or similar), at most 1000 characters after
    trimming. The value is sent trimmed.
  - A note above the submit button: "Your review appears publicly once the
    tutor approves it."
  - Submit "Submit review" / "Submitting…", fields disabled while pending.
- **Submit:** a TanStack mutation through `studentFetch`
  (`POST /api/student/reviews`) with `{ rating, comment }`. A ref guard
  against double posts, so one click sends one request.
- **On success:**
  - the 201 body, if it passes `MyReview`'s Zod check, is written into
    `myReviewQueryKey`; otherwise `myReviewQueryKey` is invalidated with
    `refetchType: "none"`;
  - a success toast "Review submitted.";
  - navigation to `/dashboard`, where the card shows the review as
    "Waiting for approval".
- **Errors:**
  - 400 "You have already written a review." (`REVIEW_EXISTS_MESSAGE`,
    via `hasErrorMessage()`): `myReviewQueryKey` is refetched, so the page
    switches to the existing-review state. No form-level error is left
    showing.
  - Other backend errors go through `applyServerErrors()`: `rating` and
    `comment` on their fields, everything else (`non_field_errors`,
    `{detail}`, network and 5xx messages) in the form-level `role="alert"`
    message above the submit button, with `whitespace-pre-line`.
- **Pages kept in `<Activity>`:** after a successful submit, a
  `useLayoutEffect` cleanup (it runs when the page is hidden) resets the
  mutation, the double-post ref and the form values, so a later visit never
  finds it "Submitting…". That visit then shows the existing-review state
  from the cache. Unsaved drafts are kept.
- **`OwnReviewCard`** (`app/dashboard/own-review-card.tsx`, client), on the
  dashboard under the schedule section:
  - Reads `myReviewQueryOptions()` on its own, separate from the schedule
    query, so a review failure never hides the schedule and a schedule
    failure doesn't depend on it.
  - Section heading "Your review" (an `h2`, focusable so spec 36 can return
    focus to it).
  - Loading: a static block.
  - Error (not 401 or 403): its own inline panel ("Your review couldn't be
    loaded") with Try again → `refetch()`.
  - 403: the card renders nothing (the schedule's own 403 already replaces
    the page for admin accounts).
  - No review: "Share how your lessons are going." and a "Write a review"
    link to `/review/new`.
  - A review: `StarRating` (spec 33), the comment as plain text
    (`whitespace-pre-line`, prose width) and the status badge. The card has
    the eosin left rule ("yours").
  - Status badge, full radius, with an icon: `approved: false` → "Waiting
    for approval" (secondary tint, clock icon); `approved: true` →
    "Published" (success fill, check icon). Never warning.
  - The card is also used, as the review display, in `/review/new`'s
    existing-review state. Props let the page omit what belongs only on
    the dashboard and set the heading level.
- **`Textarea` UI component:** `components/ui/` has none. Add shadcn's
  `textarea` and restyle it to the tokens like `input.tsx` (10px radius,
  border = input, primary focus ring).
- Page metadata for `/review/new`: title "Write a review" (through the root
  title template) and `robots: { index: false }`.
- **CLAUDE.md:** Architecture › Reviews already describes this spec. Correct
  it wherever the implementation differs, add `app/review/` to "Installed
  but not yet wired up" (the react-hook-form users), and set roadmap row 34's
  status when verified.

## Out of scope
- `/review/edit`, PATCH, prefilling the form, the "no review yet" state on
  the edit page, the "Edit" link on `OwnReviewCard` and the "Edit review"
  link on `/review/new`'s existing-review state: spec 35.
- Deleting a review, the "Delete" button on `OwnReviewCard` and
  `DeleteReviewDialog`: spec 36.
- The public `/reviews` page, the home page section, `ReviewCard`, nav,
  footer, sitemap and robots: spec 33 (done).
- Any change to `getReviews()` or the public list's cache. A new review is
  unapproved, and approval happens in the Django admin.
- Approving reviews, average rating, review count, or rating subjects or
  classes: not in the backend.
- Showing `created_at` or `updated_at` on the card.
- Tests of any kind (per CLAUDE.md).

## Routes and pages
- `/review/new` (student only)
  - Guest: `proxy.ts` redirects to `/login?next=/review/new`. After logging
    in, or registering through the login page's Register link, the student
    returns here.
  - Student without a review: heading "Write a review", the form, a back
    link to the dashboard.
  - Student with a review: the same heading, the existing-review state.
  - Admin account (no Student profile): `StudentAccountNeeded` instead of
    the page.
- `/dashboard` (student): unchanged, plus `OwnReviewCard` under the schedule.

## Backend contract
From CLAUDE.md › Backend API › Reviews and Access rules, through the
student API proxy:

- **`GET /reviews/me/`** (`GET /api/student/reviews/me`, via
  `myReviewQueryOptions()`, spec 32)
  - Response: `id`, `rating` (1–5), `comment`, `approved` (read-only),
    `created_at`, `updated_at`. Uses `rating`, `comment` and `approved`.
  - 404 while the student has no review → the query resolves `null`.
  - 401 → session end (`studentFetch`); 403 → `studentAccessFallback()`.
- **`POST /reviews/`** (`POST /api/student/reviews`)
  - Body: `rating` (whole number 1–5), `comment` (plain text, required, at
    most 1000 characters after trimming; whitespace-only is a 400 on
    `comment`; line breaks kept).
  - Success: 201 with the review (the `/reviews/me/` shape is expected and
    checked; if it doesn't match, the query is refetched on its next mount
    instead).
  - New reviews start unapproved.
  - 400 field errors `{rating: [...]}`, `{comment: [...]}`.
  - 400 `{"non_field_errors": ["You have already written a review."]}`
    when the student already has one.
  - 401 (session end), 403 (no Student profile; shown in the form-level
    alert if it ever happens after the page loaded).
  - Proxy errors: 502/504 with `{detail}` for network failures and
    timeouts.

## Behavior
1. A guest opening `/review/new` is redirected to log in, then returns.
2. A student opens `/review/new`. The heading and back link render at once
   (static shell), then a static loading block while the own-review query
   loads.
3. No review: the form appears with no rating chosen and an empty comment.
   The counter shows "0 / 1000".
4. Client validation (Zod, on submit, then live as the student fixes the
   field): no rating → "Choose a rating."; a blank or whitespace-only
   comment → a required message; over 1000 characters after trimming → a
   "1000 characters at most" message. The first invalid field takes focus.
5. Submit: button "Submitting…", fields disabled, one POST.
6. Success: cache written, "Review submitted." toast, `/dashboard`, the card
   shows the stars, the comment and "Waiting for approval".
7. Already reviewed (another tab, or a stale page): the 400 refetches the
   query, and the page shows the existing-review state.
8. Other errors: field messages or the form-level alert; the form stays
   filled and enabled.
9. A student with a review opening `/review/new` (from `/reviews`) sees the
   existing-review state, never the form.
10. An admin account sees `StudentAccountNeeded` on `/review/new`. On the
    dashboard it already sees it from the schedule's 403.
11. Dashboard: the card loads independently. Its states are loading,
    error with Try again, the empty prompt, or the review with its status.
    Once the tutor approves the review in the admin, the badge reads
    "Published" after the query next refetches (shared 30 s stale time,
    focus or remount).
12. Cache: only `myReviewQueryKey` is written or refetched. The schedule,
    availability and the public list are untouched.

## Time handling
Not applicable. No dates or times are shown or picked.

## UI notes
- Functional pages, clarity first: no lattice, no images, max width as the
  other booking pages (prose-width form).
- Star input: lucide `Star` icons, filled primary for the chosen rating and
  below, outline muted-foreground above. Each radio has a visible focus
  ring. Hover may preview the fill (150ms state change), but the selected
  value is what's announced. Never colour alone: the "n of 5" text and the
  radio names carry the value.
- Textarea: about 6 rows, resizable vertically, `whitespace-pre-line` is not
  needed in the input itself. The counter is muted-foreground, tabular
  figures, and linked to the textarea with `aria-describedby`. Over the
  limit, the counter's text says so (not colour alone).
- The approval note sits with the submit button, muted-foreground, with an
  info or clock icon.
- `OwnReviewCard`: surface + border, 16px radius, 3px eosin left rule, like
  the Free trial card. Status badge per Design › Reviews. Actions row (the
  "Write a review" link here; Edit and Delete in specs 35–36) at the card's
  foot, 44px targets.
- Existing-review state on `/review/new`: status heading, line, the card,
  "Go to dashboard".
- Mobile: single column, 16px gutter; the stars are at least 44px touch
  targets.
- Use `RadioGroup` from `components/ui/radio-group.tsx` (Base UI) or a
  native radio group for the stars, the new `Textarea`, `Field`/`FieldError`
  from `components/ui/field.tsx`, `Button`, and `toast` from
  `@/components/ui/sonner`.
- No tutor name or photo anywhere.

## Acceptance criteria
- [x] As a guest, opening `/review/new` redirects to `/login?next=%2Freview%2Fnew`, and logging in returns to `/review/new` _(verified in code — check in browser)_
- [x] As a guest, "Write a review" on `/reviews`, then Register from the login page and logging in after registering, ends on `/review/new` _(verified in code — check in browser)_
- [x] As a student with no review, `/review/new` shows the form with a "Write a review" heading and a back link to the dashboard _(verified in code — check in browser)_
- [x] Submitting with no rating shows "Choose a rating." and focuses the star group _(verified in code — check in browser)_
- [x] Submitting a whitespace-only comment shows a required message on the comment and sends no request _(verified in code — check in browser)_
- [x] The counter shows the trimmed length ("n / 1000") as I type, and a comment over 1000 trimmed characters is refused with a message _(verified in code — check in browser)_
- [x] The star radios are named "1 star" … "5 stars", arrow keys move and select, and "n of 5" updates beside them _(verified in code — check in browser)_
- [x] A screen reader announces the chosen rating without relying on the star colours _(verified in code — check in browser)_
- [x] The approval note "Your review appears publicly once the tutor approves it." is shown above the submit button _(verified in code — check in browser)_
- [x] Double-clicking "Submit review" sends one POST (network tab), and the button reads "Submitting…" while pending _(verified in code — check in browser)_
- [x] A successful submit shows "Review submitted." and goes to `/dashboard`, where the card shows the stars, the comment with its line breaks, and "Waiting for approval" with a clock icon _(verified in code — check in browser)_
- [x] After approving the review in the Django admin and refocusing the dashboard, the badge reads "Published" with a check icon _(verified in code — check in browser)_
- [x] As a student with a review, `/review/new` shows "You've already written a review.", the review card and "Go to dashboard", with no form _(verified in code — check in browser)_
- [x] With the form open in one tab and a review submitted in another, submitting again switches the page to the existing-review state _(verified in code — check in browser)_
- [x] A backend field error (e.g. forced by editing the request) appears on its field, and a 5xx or network error appears in the form-level alert, with the form still filled _(verified in code — check in browser)_
- [x] Going back to `/review/new` after a successful submit (browser back) shows the existing-review state, never "Submitting…" _(verified in code — check in browser)_
- [x] Leaving `/review/new` with a half-written review and returning keeps the draft _(verified in code — check in browser)_
- [x] As a student with no review, the dashboard card shows "Share how your lessons are going." and a "Write a review" link to `/review/new` _(verified in code — check in browser)_
- [x] The dashboard card has the eosin left rule and sits under the schedule, on both desktop and mobile widths _(verified in code — check in browser)_
- [x] With `/api/student/reviews/me` failing (e.g. blocked in devtools), the dashboard still shows the schedule, and the card shows its own error with a working Try again _(verified in code — check in browser)_
- [x] As an admin account, `/review/new` shows the "Student account needed" message with Log out and Home _(verified in code — check in browser)_
- [x] With a forged `access` cookie that Django rejects, `/review/new` ends on `/login?expired=1&next=%2Freview%2Fnew` with no error flash _(verified in code — check in browser)_
- [x] The tab title on `/review/new` is "Write a review" with the site template, and the page has `noindex` _(verified in code — check in browser)_
- [x] Both themes: the stars, badges and card meet the Design colours and are readable in light and dark _(verified in code — check in browser)_
- [x] CLAUDE.md Architecture › Reviews and "Installed but not yet wired up" match the implementation
- [x] `npx tsc --noEmit` passes
- [x] `npm run lint` passes
- [x] `npm run build` passes

## Conflicts
- **CLAUDE.md describes the full card:** Architecture › Reviews lists
  "Edit" and "Delete" on `OwnReviewCard`, and "Edit review" on
  `/review/new`'s existing-review state. The roadmap gives the Edit links to
  spec 35 and Delete to spec 36, and `/review/edit` doesn't exist yet. This
  spec leaves them out (as spec 28 left out the trial's Edit link for spec
  29), so no link leads to a not-found page.
- **No `Textarea` component:** CLAUDE.md › Reviews names a comment
  `Textarea`, but `components/ui/` has none. This spec adds shadcn's
  `textarea`, restyled to the tokens.
- **`BookingShell` doesn't watch the review query:** it covers
  availability, a class, a trial lesson and the schedule. `/review/new`
  needs the same 403 handling for `myReviewQueryOptions()` (CLAUDE.md says
  "`BookingShell`-style"). Whether to extend `BookingShell` or add a small
  review shell is decided in planning. `BookingShell` also always fetches
  availability, which this page doesn't need.
- **Star input vs. `RadioCard`:** `components/ui/radio-group.tsx`'s
  `RadioCard` is a whole card per radio, which doesn't fit a row of stars.
  The star control needs its own styling on top of Base UI's `RadioGroup`
  (or native radios), within the Design tokens.

## Open questions
None.

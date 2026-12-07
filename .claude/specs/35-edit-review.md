# Spec 35: Edit Review

- **Status:** Done
- **Created:** 2026-12-07
- **Completed:** 2026-12-07
- **Depends on:** 34-write-review.md

## Summary
A student can change the rating or comment of the one review they wrote,
on `/review/edit`. The page loads the review from `GET /reviews/me/`,
prefills the same `ReviewForm` spec 34 uses for writing, and saves with
`PATCH /reviews/me/`. A change hides a published review again until the
tutor re-approves it, and the page says so before the student saves.
Students reach the page from an Edit link on the dashboard's review card
and on `/review/new`'s existing-review state.

## User stories
- As a student, I want to change my rating or comment so that my review
  still reflects how my lessons are going.
- As a student with a published review, I want to know that a change hides
  it until the tutor approves it again so that I'm not surprised when it
  disappears from the public list.
- As a student, I want an Edit link next to my review on the dashboard so
  that I can find this page.
- As a student who opens "Write a review" after already writing one, I want
  a way to edit it from there so that I don't hit a dead end.
- As a student with no review yet who opens the edit page, I want a clear
  message and a link to write one, rather than an error.
- As someone logged in with an admin account, I want a friendly message
  rather than an error.

## Scope
- **Route `/review/edit`** (student). No id in the URL: the student has at
  most one review, and the backend addresses it as `me`. `proxy.ts` already
  protects `/review` and everything under it (spec 32), and `robots.ts`
  already disallows `/review/` (spec 33). A static shell like `/review/new`:
  `ReviewShell` with the `h1` "Edit your review" and the back link to the
  dashboard, the content loaded in the browser.
- **Access handling:** as `/review/new`. `ReviewShell` watches
  `myReviewQueryOptions()`, and its 403 renders `studentAccessFallback()`'s
  state in place of the whole page. A 401 follows `studentFetch`'s session
  end.
- **The page decides from the own-review query:**
  - Loading: a static block (no pulse or spinner).
  - Other failure (not 401 or 403), with nothing loaded: the `SubjectsPanel`
    error with Try again → `refetch()`.
  - `null` (no review): "You haven't written a review yet." with a primary
    "Write a review" link to `/review/new` and a "Go to dashboard" link. Not
    an error.
  - A review: `ReviewForm` in editing mode, prefilled with its `rating` and
    `comment`, plus its current status (`ReviewStatusBadge`) above the form
    so the student knows whether it's published.
- **Prefill:** the form mounts only once the review has loaded, with that
  review's values. A background refetch (focus, remount) never resets the
  form or overwrites what the student is typing. If a refetch returns
  `null` (deleted in another tab), the page switches to the no-review
  state.
- **`ReviewForm` in editing mode** (spec 34's form, reused, not copied):
  - Same fields, validation, counter and focus rules as writing (rating
    1–5 required, comment trimmed, 1–1000 characters).
  - The note above the submit button depends on the loaded review's status:
    published (`approved: true`) → "Changes hide it until the tutor
    approves it again."; waiting for approval → "Your review appears
    publicly once the tutor approves it."
  - Submit "Save changes" / "Saving…", fields disabled while pending, a ref
    guard against double posts.
- **Save:** a TanStack mutation through `studentFetch`
  (`PATCH /api/student/reviews/me`) with both `rating` and `comment` (the
  comment sent trimmed). Saving with nothing changed is allowed: it sends
  the same PATCH, and the backend keeps the approval as it was.
- **On success:**
  - the 200 body, if it passes `myReviewSchema`, is written into
    `myReviewQueryKey`; otherwise `myReviewQueryKey` is invalidated with
    `refetchType: "none"`;
  - a success toast "Review updated.";
  - navigation to `/dashboard`, where the card shows the saved review and
    its status as the backend returned it ("Waiting for approval" after a
    change).
- **Errors:**
  - 404 (the review was deleted elsewhere): `myReviewQueryKey` is refetched,
    so the page switches to the no-review state. No form-level error is
    left showing.
  - Other backend errors go through `applyServerErrors()`: `rating` and
    `comment` on their fields, everything else (`non_field_errors`,
    `{detail}`, a 403, network and 5xx messages) in the form-level
    `role="alert"` message above the submit button, with
    `whitespace-pre-line`. The form stays filled and enabled.
- **Pages kept in `<Activity>`:** after a successful save, a
  `useLayoutEffect` cleanup (it runs when the page is hidden) resets the
  mutation and the double-post ref, and resets the form to the saved
  review, so a later visit never finds it "Saving…" and shows the saved
  values. Unsaved edits are kept.
- **Edit links:**
  - `OwnReviewCard` on the dashboard: an "Edit" link to `/review/edit` in
    the card's `actions` row, 44px target, accessible name "Edit your
    review". Only when a review exists (the empty state keeps its "Write a
    review" link).
  - `/review/new`'s existing-review state: an outline "Edit review" link to
    `/review/edit` after "Go to dashboard".
- Page metadata for `/review/edit`: title "Edit your review" (through the
  root title template) and `robots: { index: false }`.
- **CLAUDE.md:** Architecture › Reviews already describes this spec. Correct
  it wherever the implementation differs (including the editing note's
  wording, see Conflicts), and set roadmap row 35's status when verified.

## Out of scope
- Writing a review, `POST /reviews/`, `/review/new`'s form and states:
  spec 34 (done). This spec only adds the "Edit review" link there.
- Deleting a review, the "Delete" button on `OwnReviewCard`,
  `DeleteReviewDialog` and `DELETE /reviews/me/`: spec 36.
- `PUT /reviews/me/`: edits use PATCH only (CLAUDE.md › Student API proxy).
- Disabling "Save changes" or skipping the request when nothing changed.
- A "discard changes" prompt when leaving with unsaved edits.
- Any change to `getReviews()` or the public list's cache. An edited review
  disappears from `/reviews` and the home page when the cache next
  revalidates; that delay is accepted (CLAUDE.md › Reviews).
- Approving reviews, average rating, review count, edit history, or showing
  `created_at` / `updated_at`.
- Tests of any kind (per CLAUDE.md).

## Routes and pages
- `/review/edit` (student only)
  - Guest: `proxy.ts` redirects to `/login?next=/review/edit`, and logging in
    returns here.
  - Student with a review: heading "Edit your review", the status badge,
    the prefilled form, a back link to the dashboard.
  - Student without a review: the same heading, "You haven't written a
    review yet.", "Write a review" and "Go to dashboard".
  - Admin account (no Student profile): `StudentAccountNeeded` instead of
    the page.
- `/dashboard` (student): `OwnReviewCard` gains the "Edit" link.
- `/review/new` (student): the existing-review state gains "Edit review".

## Backend contract
From CLAUDE.md › Backend API › Reviews and Access rules, through the student
API proxy (both paths already supported, spec 32):

- **`GET /reviews/me/`** (`GET /api/student/reviews/me`, via
  `myReviewQueryOptions()`)
  - Response: `id`, `rating` (1–5), `comment`, `approved` (read-only),
    `created_at`, `updated_at`. Uses `rating`, `comment` and `approved`.
  - 404 while the student has no review → the query resolves `null`.
  - 401 → session end (`studentFetch`); 403 → `studentAccessFallback()`.
- **`PATCH /reviews/me/`** (`PATCH /api/student/reviews/me`)
  - Body: `rating` (whole number 1–5), `comment` (plain text, required, at
    most 1000 characters after trimming; whitespace-only is a 400 on
    `comment`; line breaks kept).
  - Success: 200 with the review in the `/reviews/me/` shape (checked with
    `myReviewSchema` before it's written into the cache).
  - A change to rating or comment sets `approved` back to false; a PATCH
    that changes nothing keeps it.
  - 404 when the student has no review (PATCH never creates).
  - 400 field errors `{rating: [...]}`, `{comment: [...]}`.
  - 401 (session end), 403 (no Student profile; shown in the form-level
    alert if it ever happens after the page loaded).
  - Proxy errors: 502/504 with `{detail}` for network failures and
    timeouts.

## Behavior
1. A guest opening `/review/edit` is redirected to log in, then returns.
2. A student opens `/review/edit` (from the dashboard's Edit link, or
   `/review/new`'s "Edit review"). The heading and back link render at once
   (static shell), then a static loading block while the own-review query
   loads (or the cached review at once, coming from the dashboard).
3. With a review: the status badge, then the form with the review's stars
   selected ("n of 5"), the comment filled in and the counter showing its
   trimmed length. The note matches the status.
4. Client validation as in spec 34 (no rating is impossible after prefill,
   but the rules are the same): a blank or whitespace-only comment → the
   required message; over 1000 trimmed characters → the length message. The
   first invalid field takes focus.
5. Save: "Saving…", fields disabled, one PATCH.
6. Success: cache written, "Review updated." toast, `/dashboard`. After a
   change the card reads "Waiting for approval"; after an unchanged save it
   keeps its status.
7. Deleted elsewhere (spec 36 in another tab): the 404 refetches the query,
   and the page shows the no-review state.
8. Other errors: field messages or the form-level alert; the form stays
   filled and enabled.
9. A student with no review opening `/review/edit` sees the no-review state,
   never an empty form.
10. An admin account sees `StudentAccountNeeded` on `/review/edit`.
11. Cache: only `myReviewQueryKey` is written or refetched. The schedule,
    availability and the public list are untouched.

## Time handling
Not applicable. No dates or times are shown or picked.

## UI notes
- Functional page, clarity first: no lattice, no images, prose-width form,
  the same layout as `/review/new`.
- The status badge above the form is spec 34's `ReviewStatusBadge` (full
  radius, icon; "Waiting for approval" secondary tint with a clock,
  "Published" success fill with a check). Never warning.
- The note's icon: clock, as on `/review/new`, muted-foreground.
- Dashboard card: "Edit" is a 44px link in the `actions` row at the card's
  foot (bordered top, as the Free trial card's actions), leaving room for
  spec 36's "Delete" beside it.
- `/review/new`'s existing-review state: "Go to dashboard" (primary) then
  "Edit review" (outline), stacked full width on mobile, inline from `sm`.
- No-review state on `/review/edit`: short heading, then the two links, in
  the same arrangement.
- Mobile: single column, 16px gutter, stars at least 44px touch targets.
- No tutor name or photo anywhere.

## Acceptance criteria
- [x] As a guest, opening `/review/edit` redirects to `/login?next=%2Freview%2Fedit`, and logging in returns to `/review/edit` _(verified in code — check in browser)_
- [x] As a student with a review, the dashboard card shows an "Edit" link named "Edit your review" that opens `/review/edit` _(verified in code — check in browser)_
- [x] As a student with a review, `/review/new` shows an "Edit review" link after "Go to dashboard" that opens `/review/edit` _(verified in code — check in browser)_
- [x] `/review/edit` shows the heading "Edit your review", a back link to the dashboard, the review's status badge, and the form prefilled with its stars, "n of 5" and comment (line breaks kept) _(verified in code — check in browser)_
- [x] The counter shows the prefilled comment's trimmed length _(verified in code — check in browser)_
- [x] With a published review, the note reads "Changes hide it until the tutor approves it again."; with one waiting for approval, it reads "Your review appears publicly once the tutor approves it." _(verified in code — check in browser)_
- [x] Clearing the comment (or leaving only spaces) and saving shows the required message on the comment and sends no request _(verified in code — check in browser)_
- [x] Double-clicking "Save changes" sends one PATCH (network tab), and the button reads "Saving…" while pending _(verified in code — check in browser)_
- [x] Changing the rating or comment and saving shows "Review updated." and goes to `/dashboard`, where the card shows the new review and "Waiting for approval" _(verified in code — check in browser)_
- [x] Saving a published review without changing anything keeps it "Published" on the dashboard _(verified in code — check in browser)_
- [x] While editing, refocusing the window (a background refetch) doesn't reset what I've typed _(verified in code — check in browser)_
- [x] With the edit page open in one tab and the review deleted in another (or in the Django admin), saving switches the page to "You haven't written a review yet." _(verified in code — check in browser)_
- [x] A backend field error (e.g. forced by editing the request) appears on its field, and a 5xx or network error appears in the form-level alert, with the form still filled _(verified in code — check in browser)_
- [x] Going back to `/review/edit` after a successful save (browser back) shows the saved values, never "Saving…" _(verified in code — check in browser)_
- [x] Leaving `/review/edit` with unsaved changes and returning keeps them _(verified in code — check in browser)_
- [x] As a student with no review, `/review/edit` shows "You haven't written a review yet." with "Write a review" (to `/review/new`) and "Go to dashboard", and no form _(verified in code — check in browser)_
- [x] As an admin account, `/review/edit` shows the "Student account needed" message with Log out and Home _(verified in code — check in browser)_
- [x] With a forged `access` cookie that Django rejects, `/review/edit` ends on `/login?expired=1&next=%2Freview%2Fedit` with no error flash _(verified in code — check in browser)_
- [x] The tab title on `/review/edit` is "Edit your review" with the site template, and the page has `noindex` _(verified in code — check in browser)_
- [x] Both themes: the badge, stars, note and links are readable in light and dark _(verified in code — check in browser)_
- [x] CLAUDE.md Architecture › Reviews matches the implementation
- [x] `npx tsc --noEmit` passes
- [x] `npm run lint` passes
- [x] `npm run build` passes

## Conflicts
- **Editing note wording:** CLAUDE.md › Reviews says the note when editing
  is "Changes hide it until the tutor approves it again." For a review
  that's still waiting for approval nothing is public to hide, so this spec
  shows that sentence only for a published review and keeps spec 34's note
  otherwise. CLAUDE.md is updated to match.
- **`ReviewForm` is creation-only today:** its `onSubmitted` prop, POST,
  labels and `<Activity>` reset (to empty values) are written for
  `/review/new`. Spec 34 built it to be reused, so editing mode is added to
  the same component rather than a copy; how is decided in planning.
- **`OwnReviewDetails` on `/review/new` has no actions:** the existing-review
  state passes none today. The "Edit review" link is added as a page link
  after "Go to dashboard" (like `TrialStatus`'s "Edit trial lesson"), not
  inside the card, so the card on `/review/new` stays free of dashboard-only
  actions.

## Open questions
None.

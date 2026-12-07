# Spec 36: Delete Review

- **Status:** Done
- **Created:** 2026-12-07
- **Completed:** 2026-12-07
- **Depends on:** 34-write-review.md

## Summary
A student can delete the one review they wrote, from the "Your review" card
on the dashboard or from `/review/new`'s existing-review state. A
confirmation dialog shows the review and asks before
anything happens. Then `DELETE /reviews/me/` removes it, and the card goes
back to its "Write a review" empty state. This lets a student take back
feedback they no longer stand behind, and write a new review afterwards if
they want to.

## User stories
- As a student, I want to delete my review so that feedback I no longer
  agree with isn't kept or shown.
- As a student, I want to confirm before the review is deleted so that one
  wrong click doesn't lose it.
- As a student whose review was already deleted (in another tab, or by the
  tutor in the admin), I want the dashboard to just show that it's gone
  rather than an error.
- As a student who deleted my review, I want to be able to write a new one.

## Scope
- **Delete button on `OwnReviewCard`** (dashboard only): a 44px "Delete"
  button in the card's `actions` row, beside spec 35's "Edit" link, styled
  like the day list's Delete (spec 27) and the Free trial card's Cancel
  (spec 30). Accessible name "Delete your review". Shown only when a review
  exists (never on the empty, loading or error states).
- **Delete button on `/review/new`'s existing-review state** (added after
  the spec was drafted, at the user's request): a "Delete review" button
  (`destructive-soft`, the variant for controls that open delete dialogs)
  after "Edit review", in the same row (full width on mobile, inline from
  `sm`). It opens the same dialog. After a delete (or a 404) the page
  switches to the empty `ReviewForm`, since the cached review is `null`, and
  focus goes to the form's first star.
- **`DeleteReviewDialog`**, built like `DeleteClassDialog` (spec 27) on
  `components/ui/dialog.tsx`:
  - Title "Delete your review?", a one-line description that it can't be
    undone and that a new review can be written afterwards.
  - The review being deleted, so the student recognises it: its stars
    (`StarRating`) and comment (plain text, `whitespace-pre-line`, clamped to
    a few lines), with the eosin left rule of the own-review card.
  - "Keep review" (outline, initial focus) and a solid destructive "Delete
    review", which reads "Deleting…" while pending.
  - While pending: both buttons disabled, and no closing (Escape, outside
    click or Keep).
- **Delete:** a TanStack mutation through `studentFetch`
  (`DELETE /api/student/reviews/me`), with a ref guard so a double click
  sends one request.
- **On success (204)**, or **404** (already gone):
  - `myReviewQueryKey` is set to `null` in the cache, so the card switches
    at once to "Share how your lessons are going." with "Write a review";
  - the dialog closes;
  - a success toast "Review deleted.", or for a 404 an info toast "This
    review was already deleted." instead;
  - focus moves to the card's heading (`#own-review-heading`), since the
    Delete button is gone.
- **Other errors** stay in the dialog as a `role="alert"` message (the
  `StudentApiError`'s safe message, `whitespace-pre-line`), with both
  buttons enabled again so the student can retry or keep the review. This
  includes a 403, 5xx, and the proxy's 502/504 network and timeout
  messages.
- **401:** `studentFetch` ends the session; the dialog stays pending until
  the redirect to `/login?expired=1&next=%2Fdashboard`, with no error flash.
- **A refetch that drops the review** while the dialog is open (deleted in
  another tab, focus refetch returns `null`) closes the dialog.
- Focus returns to the Delete button when the dialog is closed with "Keep
  review", Escape or an outside click.
- **CLAUDE.md:** Architecture › Reviews already describes this spec
  ("Delete (spec 36)"). Correct it wherever the implementation differs, and
  set roadmap row 36's status when verified.

## Out of scope
- Writing a review and `/review/new`: spec 34 (done).
- Editing a review, `/review/edit` and the Edit link: spec 35 (done). This
  spec doesn't add a Delete action to `/review/edit`.
- Any change to `getReviews()` or the public list's cache. A deleted review
  that was published stays on `/reviews` and the home page until the cache
  next revalidates (up to its cache life); that delay is accepted, as with
  approvals and edits (CLAUDE.md › Reviews).
- Undo, a soft delete, or a "deleted" history.
- Deleting weekly classes or cancelling the trial lesson: specs 27 and 30
  (done).
- Tests of any kind (per CLAUDE.md).

## Routes and pages
- `/dashboard` (student only; guests are redirected to
  `/login?next=%2Fdashboard` by `proxy.ts`, admin accounts see
  `StudentAccountNeeded` from the schedule's 403): the "Your review" card
  gains the "Delete" button and its dialog. No new routes.
- `/review/new` (student only): the existing-review state gains "Delete
  review" and the same dialog.

## Backend contract
From CLAUDE.md › Backend API › Reviews and Access rules, through the student
API proxy (the path and method are already supported, spec 32):

- **`DELETE /reviews/me/`** (`DELETE /api/student/reviews/me`)
  - No request body.
  - Success: 204, empty body (`studentFetch` resolves `undefined`). The
    student can then `POST /reviews/` again.
  - 404 while the student has no review → treated as already deleted.
  - 401 → session end (`studentFetch`).
  - 403 (no Student profile) → the dialog's error message. Not expected
    here, since the dashboard is already replaced for admin accounts.
  - Proxy errors: 502/504 with `{detail}` for network failures and
    timeouts; 403 when the `Origin` doesn't match `SITE_URL`.
- **`GET /reviews/me/`** (via `myReviewQueryOptions()`, unchanged): the
  card's data. Its cache entry is set to `null` after a delete; the next
  read returns 404 → `null`, which agrees.

## Behavior
1. A student with a review opens `/dashboard`. The "Your review" card shows
   the review with "Edit" and "Delete" in its actions row.
2. Clicking "Delete" opens the dialog with the review's stars and comment.
   Focus is on "Keep review".
3. "Keep review", Escape or an outside click closes the dialog with no
   request; focus returns to "Delete".
4. "Delete review": the button reads "Deleting…", both buttons are disabled
   and the dialog can't be closed. One DELETE is sent however fast the
   clicks.
5. 204: the card shows the empty state with "Write a review", the dialog
   closes, "Review deleted." shows, and focus is on the "Your review"
   heading.
6. 404: the same, with the info toast "This review was already deleted."
7. Any other error: the message appears in the dialog above the buttons;
   the buttons re-enable. Retrying sends a new request; "Keep review"
   closes the dialog and clears the error for next time.
8. 401: the session ends and the page goes to the login page with the
   expired notice; the dialog never shows an error.
9. A background refetch that finds no review while the dialog is open
   closes it.
10. After deleting, "Write a review" leads to `/review/new`, which shows the
    form (the cached review is `null`), and a new `POST` succeeds.
11. If `/review/edit` is kept in `<Activity>` from an earlier visit, it
    follows the cache: it shows "You haven't written a review yet." (spec
    35's no-review state), never the old form.
12. Cache: only `myReviewQueryKey` is written. The schedule, availability
    and the public reviews list are untouched.

## Time handling
Not applicable. No dates or times are shown or picked.

## UI notes
- Functional page, clarity first: no lattice or images in the card or the
  dialog.
- "Delete" matches the existing 44px text actions (spec 27's day list
  Delete, spec 30's Cancel): same size, weight and focus ring, with a trash
  icon, beside "Edit" in the card's bordered actions row.
- Dialog: `components/ui/dialog.tsx` as in specs 27 and 30 (16px radius,
  the one elevation, 180ms fade and scale, no corner close button). The
  review summary uses the eosin left rule ("yours"), surface or tint as the
  Free trial summary in `CancelTrialDialog`. Stars filled primary with the
  screen-reader text "n out of 5 stars".
- Confirm button: solid destructive with on-destructive text. The error
  message uses destructive text, as in the other confirm dialogs.
- Buttons stack full width on mobile and sit inline from `sm`, as the other
  confirm dialogs' footers.
- No tutor name or photo anywhere.

## Acceptance criteria
- [x] As a student with a review, the dashboard card shows "Delete" beside "Edit", with the accessible name "Delete your review" and a 44px target _(verified in code — check in browser)_
- [x] As a student with no review, the card shows "Write a review" and no "Delete" _(verified in code — check in browser)_
- [x] Clicking "Delete" opens "Delete your review?" showing the review's stars and comment, with focus on "Keep review" _(verified in code — check in browser)_
- [x] "Keep review", Escape and an outside click each close the dialog without a request (network tab), and focus returns to "Delete" _(verified in code — check in browser)_
- [x] Double-clicking "Delete review" sends one DELETE (network tab), and the button reads "Deleting…" while pending _(verified in code — check in browser)_
- [x] While the delete is pending, Escape, an outside click and "Keep review" don't close the dialog _(verified in code — check in browser)_
- [x] After a successful delete, the card shows "Share how your lessons are going." with "Write a review", the toast "Review deleted." appears, and focus is on the "Your review" heading _(verified in code — check in browser)_
- [x] With the review already deleted elsewhere (another tab or the Django admin), confirming shows the info toast "This review was already deleted." and the empty state, with no error _(verified in code — check in browser)_
- [x] A 5xx or network failure (e.g. the backend stopped) shows the message inside the dialog; the buttons re-enable and a retry sends a new request _(verified in code — check in browser)_
- [x] With the dialog open, deleting the review in another tab and refocusing the window closes the dialog _(verified in code — check in browser)_
- [x] After deleting, "Write a review" opens `/review/new` with the form, and submitting a new review works _(verified in code — check in browser)_
- [x] As a student with a review, `/review/new` shows "Delete review" after "Edit review"; confirming deletes the review, shows "Review deleted.", and the page switches to the empty form with focus on the first star _(verified in code — check in browser)_
- [x] On `/review/new`, "Keep review" closes the dialog without a request and focus returns to "Delete review" _(verified in code — check in browser)_
- [x] With a forged `access` cookie that Django rejects, confirming the delete ends on `/login?expired=1&next=%2Fdashboard` with no error flash _(verified in code — check in browser)_
- [x] The schedule and Free trial card are unchanged by a delete (no refetch of the schedule in the network tab) _(verified in code — check in browser)_
- [x] Both themes: the Delete button, dialog, review summary, destructive button and error message are readable in light and dark _(verified in code — check in browser)_
- [x] CLAUDE.md Architecture › Reviews matches the implementation
- [x] `npx tsc --noEmit` passes
- [x] `npm run lint` passes
- [x] `npm run build` passes

## Conflicts
- **Review shown in the dialog:** CLAUDE.md › Reviews describes the dialog
  only as "built like `DeleteClassDialog`". That dialog shows the class it
  deletes, so this spec shows the review (stars and a clamped comment) the
  same way. CLAUDE.md is updated to say so.
- **Focus after delete:** CLAUDE.md says focus returns to the card's
  heading. The other dialogs return focus to their opener when it still
  exists; here the opener always disappears on success, so focus goes to
  the heading after a delete or a 404, and to "Delete" after a cancel. This
  agrees with CLAUDE.md; noted so the "Keep" case isn't missed.

## Open questions
None.

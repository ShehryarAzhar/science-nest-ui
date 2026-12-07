# Spec 33: Public Reviews

- **Status:** Done
- **Created:** 2026-12-07
- **Completed:** 2026-12-07
- **Depends on:** 18-home-page.md, 19-public-seo-metadata.md, 32-reviews-data.md

> **Later changes (2026-12-08):** the public list is no longer cached.
> `getReviews()` was replaced by `getReviewsPage(page)` (read per request,
> rendered in `<Suspense>`), and `/reviews` is paginated, 10 a page, now that
> `GET /reviews/` returns DRF's page-number envelope. Where this spec says
> otherwise, CLAUDE.md › Architecture › Reviews is current.

## Summary
Shows approved student reviews to everyone: all of them on a new public
`/reviews` page, and the newest three on the home page. Guests deciding
whether to book get social proof from real students. Both surfaces are
static and server-rendered from spec 32's cached `getReviews()`, with no
cookie reads. A "Write a review" link leads students (and guests, through
login) to spec 34's form.

## User stories
- As a guest, I want to read what other students say about Science Nest so
  that I can trust the service before booking a trial.
- As a guest on the home page, I want to see a few recent reviews without
  leaving the page, and a link to read them all.
- As a student, I want a "Write a review" link on the reviews page so that I
  can add my own. If I'm logged out, I want to come back to the form after
  logging in.
- As any visitor, I want the rest of the home page to keep working if the
  reviews can't be loaded.

## Scope
- **`ReviewCard`** (server): one approved review, per Design › Reviews:
  surface + border, 16px radius, the read-only star rating, the comment as
  plain text (`whitespace-pre-line`, prose width, long unbroken words wrap
  instead of overflowing), then `reviewer_name` and the month and year in
  muted-foreground. No quote marks, avatars or initials.
- **Read-only star rating:** five lucide `Star` icons, the first `rating`
  filled primary and the rest outline muted-foreground, with screen-reader
  text "<n> out of 5 stars" (the icons are hidden from assistive tech). It
  must be reusable by spec 34's dashboard card.
- **`ReviewList`** (server, `app/reviews/review-list.tsx`): reads
  `getReviews()` and renders `ReviewCard`s as a list, newest first (the
  backend's order, never re-sorted). Props: `limit` (optional, the first N)
  and `headingLevel` (`"h2"` default, `"h3"` on the home page) for each
  card's heading, which names the reviewer so screen-reader users can move
  between reviews by heading.
- **`ReviewsErrorBoundary`** (`catchError` from `next/error`, client): built
  like `SubjectsErrorBoundary`: a `SubjectsPanel`-style alert "Reviews
  couldn't be loaded", "Please try again in a moment." and Try again →
  `retry()`. The error's own message is never shown.
- **`/reviews` page** (`app/reviews/page.tsx`, static):
  - `h1` "Reviews", one intro line saying these are reviews from Science
    Nest students, and a "Write a review" link to `/review/new` (a button
    link, as the booking links).
  - The full list in `ReviewsErrorBoundary`, below the header, so the
    header and link stay up on failure.
  - Empty state when nothing is approved: a short line ("No reviews yet.")
    and the same "Write a review" link is still reachable. No image.
  - `publicPageMetadata({ title: "Reviews", description, path: "/reviews" })`
    with a new `REVIEWS_DESCRIPTION` constant in `lib/site-metadata.ts`.
- **Home page section** (`app/page.tsx`):
  - A new section after "How it works" and before "Start with a free trial
    lesson", `h2` "What students say", the three newest reviews
    (`ReviewList limit={3} headingLevel="h3"`) and a "Read all reviews" link
    to `/reviews`, styled like the existing "All subjects" link.
  - With no approved reviews, the whole section (heading and link included)
    is not rendered.
  - Wrapped in `ReviewsErrorBoundary` around that section only: on failure
    the section shows the error panel (under its heading) and every other
    section renders as before.
  - The booking links and the rest of the page are unchanged.
- **Navigation:** "Reviews" (`/reviews`) after "Subjects" in both header
  branches (guest: Subjects, Reviews, Log in, Register; student: Subjects,
  Reviews, Dashboard, Account), on desktop and in the mobile Menu, with the
  existing current-page marking (whole-segment match, so `/review/new`
  doesn't mark it). The footer links "Reviews" next to "Subjects".
- **SEO:** `/reviews` in `app/sitemap.ts` (a fixed URL, no extra fetch), and
  `/review/` (with the trailing slash) added to `robots.ts`'s disallow list,
  never `/review`, which would also block `/reviews`. The robots comment
  stays accurate.
- **CLAUDE.md:** Architecture › Reviews (public list), SEO metadata and UI
  stack already describe this; correct them wherever the implementation
  differs.

## Out of scope
- `/review/new`, `ReviewForm`, its schema, `POST` handling, the
  existing-review state and the dashboard's `OwnReviewCard`: spec 34.
- `/review/edit` and the card's Edit link: spec 35.
- Deleting a review: spec 36.
- Showing the logged-in student's own unapproved review anywhere public, or
  any cookie read on `/reviews` or `/`.
- Average rating, review count, star filters, sorting, pagination or "load
  more": the backend provides none, and none are computed.
- A `/reviews/[id]` page (no backend endpoint), structured data
  (`schema.org` review markup), or a reviews image.
- Changes to `getReviews()` or its cache life (spec 32).

## Routes and pages
- `/reviews` (public, static): header with "Write a review", then all
  approved reviews, the empty state, or the inline error panel.
- `/` (public, static): gains the "What students say" section (hidden when
  empty).
- `/review/new` is only linked here; guests are sent to
  `/login?next=%2Freview%2Fnew` by the proxy (spec 32). The page itself is
  spec 34 (not-found for a logged-in student until then).

## Backend contract
Read only, through spec 32's `getReviews()` (never called directly):

- **`GET /reviews/`** (public, no token): approved reviews only, newest
  first, each `id`, `rating` (whole number 1–5), `comment` (plain text, line
  breaks kept, at most 1000 characters), `reviewer_name` ("Ali K.", or
  "Student") and `created_at` (ISO 8601 UTC). No pagination, average or
  count, and no `GET /reviews/{id}/`.
- Failures (HTTP error, network, invalid body) surface as `getReviews()`'s
  thrown "Couldn't fetch reviews from API_BASE_URL. Is the backend
  running?", caught by `ReviewsErrorBoundary`. No 401 or 403 applies: the
  endpoint is public.

## Behavior
- **Static rendering:** both pages prerender at build time from the cached
  list and revalidate with its cache life (hours). A newly approved review
  can take up to that long to appear; accepted.
- **Build:** with zero approved reviews the build succeeds. With the backend
  down, the build fails (as for subjects); a failed runtime revalidation
  keeps the previously cached page.
- **Loading:** none visible; the content is in the static HTML.
- **Empty:** `/reviews` shows the empty state; the home section is absent.
- **Error (only when no cached list exists):** the inline panel with Try
  again in place of the list (on `/reviews` below the header, on `/` under
  the section's heading). The rest of each page is unaffected.
- **Comments** are rendered as text, never HTML or Markdown; line breaks are
  kept, other whitespace collapses as `whitespace-pre-line` does.
- **"Write a review":** a plain link for everyone. Guests go through
  `/login?next=/review/new`; the login page's Register link carries `next`
  (spec 14). Never a direct link to `/register`.
- **Auth:** none. No cookies, no student API calls, no admin-account
  handling on these pages.
- **Cache invalidation:** none; nothing is mutated.

## Time handling
- `created_at` is shown as month and year only ("November 2026"), formatted
  on the server in UTC (`timeZone: "UTC"`, English month names), after
  parsing with `parseUtcInstant()`. Month precision makes the student's zone
  irrelevant, so no client-side conversion is needed and the pages stay
  static.
- No "now" is read (no relative dates like "2 weeks ago"), so Cache
  Components' prerender rules aren't affected.

## UI notes
- Follows Design › Reviews and the "Stained slide" tokens: no new colours,
  radii, shadows or motion; no hex lattice behind the reviews; no images.
- Cards: `rounded-lg` (16px, the theme's card radius; `rounded-2xl` isn't
  defined) border on surface, padding on the 4px grid;
  stars at the top, comment in body text at prose width, byline at 14px
  muted-foreground. Stars use `fill-primary text-primary` for filled and
  `text-muted-foreground` outlines for empty.
- `/reviews`: functional page width (max 72rem container as other public
  pages), cards in a single column at prose width for easy reading; 16–24px
  gaps.
- Home: a 3-column grid from `lg`, stacked below; the section uses the home
  page's existing section spacing (96px / 56px mobile) and top border.
- Header: check that the extra nav item fits at `md` (768px) with the theme
  toggle, on both branches; the mobile Menu simply gains one item.
- Links meet the 44px touch target as the existing "All subjects" and footer
  links do.
- No tutor name or photo anywhere; reviewer names come only from the API.

## Acceptance criteria
- [x] `/reviews` loads as a guest and as a student without a redirect, and
  is prerendered in the `npm run build` output (◐ with a revalidate time,
  like `/subjects`: only the header nav's cookie read is dynamic) _(verified in code — check in browser)_
- [x] `/reviews` shows every approved review, newest first, and no
  unapproved review (including the logged-in student's own) _(verified in code — check in browser)_
- [x] Each card shows the stars, the comment with its line breaks, the
  reviewer name and "Month YYYY", with no quote marks, avatars or initials _(verified in code — check in browser)_
- [x] A review rated 4 shows four filled primary stars and one outline star,
  and a screen reader announces "4 out of 5 stars" _(verified in code — check in browser)_
- [x] A 1000-character comment with no spaces wraps inside the card on a
  375px-wide screen without horizontal scrolling _(verified in code — check in browser)_
- [x] A comment containing `<b>hi</b>` or `**hi**` shows those characters
  literally _(verified in code — check in browser)_
- [x] Each card has a heading naming the reviewer: `h2` on `/reviews`, `h3`
  on the home page _(verified in code — check in browser)_
- [x] With no approved reviews, `/reviews` shows the empty state with a
  "Write a review" link, and the home page has no "What students say"
  section _(verified in code — check in browser)_
- [x] The home page shows at most the three newest reviews and a "Read all
  reviews" link to `/reviews`, between "How it works" and the final call to
  action _(verified in code — check in browser)_
- [x] With no cached list and the backend down (e.g. `npm run dev` with
  Django stopped), the home page shows the reviews error panel with Try
  again while the hero, subjects (if cached) and other sections still
  render; `/reviews` shows the panel below its header _(verified in code — check in browser)_
- [x] Try again re-renders the reviews once the backend is back _(verified in code — check in browser)_
- [x] "Write a review" on `/reviews` as a guest leads to
  `/login?next=%2Freview%2Fnew` _(verified in code — check in browser)_
- [x] "Reviews" appears after "Subjects" in the header for guests and
  students, on desktop and in the mobile Menu, and is marked current on
  `/reviews` but not on `/review/new` _(verified in code — check in browser)_
- [x] The footer links to `/reviews` _(verified in code — check in browser)_
- [x] The header nav doesn't wrap or overflow at 768px wide in either branch _(verified in code — check in browser)_
- [x] `/sitemap.xml` lists `/reviews` _(verified in code — check in browser)_
- [x] `/robots.txt` disallows `/review/` and does not disallow `/reviews` _(verified in code — check in browser)_
- [x] `/reviews` has title "Reviews · Science Nest", a description, a
  canonical `/reviews` URL and Open Graph tags with the share image _(verified in code — check in browser)_
- [x] Both themes: cards, stars and byline are legible in light and dark mode _(verified in code — check in browser)_
- [x] CLAUDE.md Architecture › Reviews, SEO metadata and UI stack match the
  implementation
- [x] `npx tsc --noEmit` passes
- [x] `npm run lint` passes
- [x] `npm run build` passes

## Conflicts
- **Home section placement isn't in CLAUDE.md:** Architecture › Reviews says
  the home page shows the latest three but not where. This spec places it
  after "How it works", before the final call to action, so the closing CTA
  stays last.
- **Error vs. empty on the home page:** CLAUDE.md hides the section when
  there are no reviews but wraps it in `ReviewsErrorBoundary` on failure.
  So the heading lives inside the boundary's content (shown on success with
  reviews, and in the error fallback), not outside it, or an empty list
  would leave a bare heading.
- **Robots comment:** `robots.ts` says it disallows the student routes from
  `proxy.ts`, but `/review` has been a student route since spec 32 without a
  disallow. This spec closes that gap with `/review/`.
- **Card heading vs. byline order:** Design › Reviews puts the reviewer name
  after the comment in muted text, while CLAUDE.md gives each card a heading
  (`h2`/`h3`). The heading must name the reviewer without changing the
  visual order (e.g. a visually hidden heading), decided in planning.

## Open questions
None.

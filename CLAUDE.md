# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

- `npm run dev` — dev server on http://localhost:3000 (Turbopack)
- `npx tsc --noEmit` — type-check
- `npm run lint` — ESLint 9 flat config (`eslint-config-next` core-web-vitals + typescript)
- `npm run build` — production build. Needs the backend at `API_BASE_URL`: `/subjects` and every `/subjects/<slug>` are prerendered from it, and an empty subjects list fails the build

## No tests

Do not write tests of any kind (unit, integration, component, end-to-end), test files (`*.test.ts`, `*.spec.ts`, `__tests__/`), test utilities or mocks. Do not install testing tools (Jest, Vitest, Testing Library, Playwright, Cypress, MSW, etc.), add test scripts or config, or suggest adding tests.

When finishing a task, verify only with `npx tsc --noEmit`, `npm run lint` and `npm run build`.

## Next.js version caveat

Next.js 16.5 with React 19.3: APIs differ from older versions. Check the bundled docs in `node_modules/next/dist/docs/` before writing framework code. Already in use:

- **`proxy.ts`** (root) replaces `middleware.ts` and exports `proxy(request)`.
- `cookies()` from `next/headers` is async.
- Global route-typed helpers like `LayoutProps<"/">` instead of hand-written prop types.
- `next.config.ts` enables `cacheComponents`, `partialPrefetching`, `experimental.agentFeedback` and `experimental.agentUpgrade: "security"`. With Cache Components, dynamic data access (cookies, uncached fetches) must sit inside `<Suspense>` or be explicitly cached.

## About the app

**Science Nest** is a booking web app for a science tutor. Students register, browse subjects, book a free 60-minute trial lesson and book recurring weekly classes. Teacher and admin work happens only in the Django admin: no admin or teacher pages here. Never show the tutor's name or photo.

Tutor credentials (fine to show): MPhil in Biochemistry and Molecular Biology, 8+ years of teaching experience.

Lessons are online, on Zoom or Google Meet. The tutor sends the meeting link before each lesson on WhatsApp (the registered phone number) or by email. The app doesn't store or show links; the dashboard and the trial booking confirmation say how the link arrives.

Subjects: Biology and Chemistry (O Level, A Level), Physics (O Level), Science (All Levels 1–O), Biochemistry (University), Molecular Biology (University).

Pages: home, subjects list and detail, reviews (all public), register, login, student dashboard (schedule, weekly cost, own review), book or edit a weekly class, book, edit or cancel the trial lesson, write or edit a review, and a read-only account page. No profile editing, password reset or password change.

Reviews: each student can write one review of the whole service (not a subject or class): 1–5 stars and a comment, editable and deletable. It's public only after the tutor approves it in the Django admin, and an edit hides it again until re-approved. Approved reviews appear on the home page (latest few) and on `/reviews` (all).

Booking buttons on public pages are the same for guests and students: "Book a free trial" → `/trial-lesson/new` and "Book a weekly class" → `/classes/new`, with `?subject=<slug>` (the slug, not the id) where relevant. The proxy sends guests to `/login?next=…`, and the login page's Register link carries `next`, so they return after signing up. Never link guests to `/register` directly (a logged-in student would be redirected to `/dashboard` and lose the target). This keeps public pages static (no cookie reads). Since they can't hide the trial button, `/trial-lesson/new` shows an existing trial lesson with a dashboard link, not an error.

## Backend API

Django REST Framework + MySQL, auth via Djoser + SimpleJWT.

- Auth header is `Authorization: JWT <token>` (not Bearer). Every path ends with a slash.
- Every date and time is UTC; the frontend converts to local time. A weekly UTC weekday + hour uses the offset in force at its next real occurrence (the first at or after "now" or the given reference instant), never the offset at the reference instant, so a slot just after a daylight-saving change shows the right local time.
- Errors use DRF format: `{field: [msgs]}`, `non_field_errors` or `{detail}`.

**Auth (`/auth/`)**
- `POST users/`: username, email, password, first_name, last_name, phone_number (required, optional `+` then 7–15 digits, no surrounding whitespace, any country, not unique). Creates a Student profile; active immediately (no email activation).
- `POST jwt/create/`: username + password → `access`, `refresh`. `POST jwt/refresh/`: refresh → `access` only.
- `GET users/me/`: username, email, first_name, last_name, phone_number (null for admin accounts). Read-only.
- No logout or blacklist endpoint: logout only deletes the app's cookies; a refresh token stays valid until it expires.

**Subjects (public):** `GET /subjects/`, `GET /subjects/{slug}/`
- id, name, slug, description (plain text, may be blank), levels, price_40_min, price_60_min (USD numbers).
- `levels`: `{code, name}` list. Codes `o_level`, `a_level`, `all_levels` (All Levels (1-O Level)), `university`.

**Weekly classes (student CRUD):** `/classes/`, `/classes/{id}/`
- Send: subject (id), level (code), day (`monday`–`sunday`), time (full hour, UTC), duration (40 or 60).
- Returns: id, subject `{id, name, slug, levels}`, level `{code, name}`, day, day_display, time (`"HH:MM:SS"` UTC), duration. No price.
- Level must be one of the subject's. One booking per weekday + hour across all students, and not on a slot held by an upcoming trial lesson.

**Trial lesson (student CRUD):** `/trial-lessons/`, `/trial-lessons/{id}/`
- Send: subject (id), level (code), starts_at (ISO 8601 UTC, full hour, future). Always 60 minutes and free.
- Returns: id, subject, level (as above), starts_at (`"2026-11-02T14:00:00Z"`), completed (read-only). No `ends_at`.
- One per student; can't clash with a weekly class or another trial lesson.
- The backend accepts any future full hour; the picker offers only hours at least 24 hours ahead (a frontend rule, so the tutor can send the link).
- Locked when `completed` (set in admin) or `starts_at` is at or before now: edit and delete return 403; still readable. Detect it from those fields without waiting for a 403.

**Schedule (student):** `GET /schedule/` → `{weekly_classes, trial_lesson, weekly_cost}`
- Weekly classes carry the class fields plus `price` (their duration's current price). trial_lesson is the object or null, shown even when completed or past. weekly_cost is the sum of prices (`0` with none). Sorted by UTC day and time. Prices are JSON numbers with 2 decimals.

**Availability (student):** `GET /availability/`
- `weekly_classes: [{day, time, mine}]` and `trial_lessons: [{starts_at, day, time, mine}]` (upcoming only). No ids, subjects, levels or who booked.
- Only greys out taken slots. Booking routes still validate and can return 400 "This timeslot is already booked.": show it and refetch availability.
- Weekly picker blocks every weekly class day + time and every trial lesson's day + time. Trial picker blocks every date on a weekly class day + time and each exact trial starts_at. When editing, the booking's own slot stays selectable.

**Reviews:** `GET /reviews/` (public), `POST /reviews/` (student), `GET`/`PUT`/`PATCH`/`DELETE /reviews/me/` (student)
- Any student can write one, booked or not. Send: rating (1–5) and comment (required, at most 1000 characters after trimming; whitespace-only is a 400 on `comment`; line breaks kept).
- One per student: a second `POST` → 400 `{"non_field_errors": ["You have already written a review."]}`.
- `GET /reviews/`: approved only, newest first, 10 a page (`?page=N`) in DRF's envelope (`count`, `next`, `previous`, `results`). Each: `id`, rating, comment, `reviewer_name` ("Ali K.", or "Student" with no first name), `created_at`. Past the last page → 404 `{"detail": "Invalid page."}`; no reviews → empty `results`. No average and no `GET /reviews/{id}/`.
- `/reviews/me/`: id, rating, comment, `approved` (read-only), `created_at`, `updated_at`. Every method is 404 while there's none (`PUT` never creates). `DELETE` → 204, then they can `POST` again.
- New reviews start unapproved; a `PUT`/`PATCH` that changes rating or comment unapproves it, one that changes nothing keeps it.

**Access rules:** `/classes/`, `/trial-lessons/`, `/schedule/`, `/availability/`, `POST /reviews/` and `/reviews/me/` return 401 without a token and 403 for a user with no Student profile (admin accounts): show those a friendly message (see Student access guard).

## Design

Every page and component follows this section. For any UI work, use the frontend-design skill (frontend-design plugin) before writing the UI code. It may shape layout and details, but never change the direction or add colours, fonts, radii or motion beyond these. Use the theme tokens.

**Direction: "Stained slide."** Histology colours, hematoxylin violet and eosin pink, on calm cool-white "glass". Exact, academic and trustworthy, not playful. The nest appears as a hexagon lattice (benzene ring, cell, honeycomb). Functional pages (dashboard, pickers, forms) put clarity first: no decoration.

**Colours** (light / dark; tokens in `app/globals.css`):
- background `#F7F7FB` / `#14122A` · surface (card, popover) `#FFFFFF` / `#1D1A38`
- foreground `#1C1A33` / `#ECEAF7` · muted-foreground `#5B5873` / `#A9A5C4`
- primary `#3D2F8F` / `#A89CF5`, on-primary `#FFFFFF` / `#14122A` (buttons, links, selected, ring)
- eosin `#C2295E` / `#FF7AA8`, on-eosin `#FFFFFF` / `#14122A` (brand accent: "yours", trial lesson, hero; never errors)
- secondary = accent tint `#ECE9F8` / `#2A2550`, text `#2D2370` / `#DCD7FA`
- muted `#EEEDF3` / `#232040` · border = input `#DCDAE8` / `#34304F`
- destructive `#B42318` / `#FF8A7A`, on-destructive `#FFFFFF` / `#14122A` (solid confirm buttons in delete and cancel dialogs, error toasts)
- success `#1E7A4C` / `#5FD39A`, on-success `#FFFFFF` / `#14122A` (confirmations)
- warning `#F2B53A` / `#F5C451`, on-warning `#1C1A33` / `#14122A` (locked trial lesson, "slot was just taken"). Only as a fill with on-warning text, never text on the background, always with an icon.
- All text pairs meet WCAG AA.

**Type:** headings Source Serif 4 (600; hero 700, -0.01em); body and UI Atkinson Hyperlegible Next (400/600), both via `next/font` (`app/fonts.ts`). Scale 14/16/20/25/31/39/49px, body line-height 1.6, prose max 65ch, `tabular-nums` for times and prices. No all-caps or eyebrow labels, no single-word highlight in headlines, no `→` in buttons.

**Shape and depth:** radius 10px (buttons, inputs), 16px (cards, panels, dialogs), 8px (slot cells), full (badges). No card shadows: borders and tints carry structure. One elevation for popovers, dialogs and menus: `0 12px 32px -12px rgb(61 47 143 / .28)` (dark: `rgb(0 0 0 / .6)`).

**Spacing:** 4px grid; marketing sections 96px vertical (56px mobile); functional pages 16–24px gaps, max width 72rem; mobile-first, 16px gutter.

**Motion:** one moment only, the home hero's hex lattice drawing in (~800ms). Otherwise only in response to the user: 150ms state changes, 180ms dialog and popover fade and scale. No scroll-reveal. Respect `prefers-reduced-motion` (static lattice, instant transitions).

**Motif:** thin hex lattice (1px, low-opacity primary) only in the home hero and subject headers, plus the single-hex logo mark (and the share image). Never behind forms, pickers or the schedule.

**Slot pickers and schedule** (never colour alone):
- available: surface + border; primary border on hover or focus
- taken: muted fill, hatch pattern, "Taken", disabled
- mine: 2px eosin outline + dot + "Yours" (own slot stays selectable when editing)
- selected: primary fill, check icon
- Schedule: desktop week grid in local time, weekly classes as tint blocks with a 3px primary left rule; mobile: list grouped by day. Weekly cost in tabular figures.
- Trial lesson: one-time, so never in the weekly grid or styled like a repeating block: its own eosin-accented "Free trial" card above the grid, with full local weekday, date and hour.

**Reviews** (never colour alone):
- Stars: five lucide `Star` icons, filled primary for the rating, outline muted-foreground for the rest, with screen-reader text ("4 out of 5 stars"); in the form, a visible "4 of 5".
- Public card: surface + border, 16px radius, stars, the comment as plain text (`whitespace-pre-line`, prose width), then `reviewer_name` and month and year in muted-foreground. No quote marks, avatars or initials.
- Own review status, a full-radius badge with an icon: "Waiting for approval" (secondary tint, clock) or "Published" (success fill, check). Never warning.
- The own review card on the dashboard has the eosin left rule, like the Free trial card.

### Images

Transparent WebP illustrations in `public/images/`, only where listed. Never in forms, pickers or the schedule. No people or faces.

**Style:** flat textbook-plate illustration in H&E colours: eosin `#C2295E` outlines, fills `#A89CF5` / `#FF7AA8`, small `#3D2F8F` details, no black, white or gradients. If one fails in dark mode, add `<name>-dark.webp` for that image only.

| File | Used in | Min size | Alt |
|---|---|---|---|
| `hero-specimen.webp` | Home hero | 1120×1120 | "Illustration of stained cells seen through a microscope" |
| `subjects/<slug>.webp` | Subject cards and detail | 480×480 | `""` |
| `empty-schedule.webp` | Dashboard empty state | 640×478 | `""` |
| `not-found.webp` | `not-found.tsx` | 640×640 | `""` |

Subject slugs: `biology`, `chemistry`, `physics`, `science`, `biochemistry`, `molecular-biology`; the path is built from the slug, no mapping table.

**Google Flow prompt** = opening + subject + ending.
- Opening: "Flat vector scientific illustration in the style of a modern textbook plate, coloured like an H&E-stained microscope slide: uniform medium-weight rounded outlines in eosin pink #C2295E, fills in soft violet #A89CF5 and light pink #FF7AA8, small deep violet #3D2F8F details, no black, no white areas, no gradients, flat even lighting, moderate detail."
- Ending: "isolated subject, centred, plain solid flat white background, no shadow on the ground, no text, no watermark"
- Subjects: hero, tightly packed hexagonal stained cells in a circular microscope field. biology, an animal cell with nucleus and mitochondria. chemistry, a conical flask with a benzene ring rising from it. physics, a convex lens focusing light rays. science, a leaf, a beaker and a magnet. biochemistry, an enzyme binding a substrate (lock and key). molecular-biology, a DNA helix partly unzipping beside an mRNA strand. empty-schedule, an empty slide and petri dish. not-found, a magnifying glass over an empty slide.

**Rules:**
- `SpecimenImage` (`components/specimen-image.tsx`, client) is the only way to show them: wraps `next/image` with string paths (never static imports), required `alt`, `width`, `height`, optional `fallback`; lazy by default.
- A missing image never shows a broken icon: hidden until loaded; on failure the hero shows only the lattice, a subject image the hex logo mark, others nothing.
- The hero alone uses `visibleBeforeHydration` (paints before hydration; before that a failed load may show the browser's broken image, accepted) and `loading="eager"` + `fetchPriority="high"` (`priority` is deprecated).
- The share image `app/opengraph-image.tsx` is generated at build time, light colours only, with the light horizontal logo, the lattice and the fonts bundled in `assets/fonts/` (not `SpecimenImage`).

### Logo

- **Mark** (viewBox 48): pointy-top hexagon, circumradius 21, stroke 3, round joins; bowl `M14.031 19.351 A11 11 0 1 0 33.969 19.351`, stroke 3, round caps; dot at (24, 29), r 4. Hexagon and bowl primary, dot eosin.
- **Wordmark:** "Science Nest" in Source Serif 4 SemiBold, outlined, with a hexagon for the dot on the "i".
- Files `public/logo/science-nest-{horizontal,vertical,mark}{,-dark,-mono}.svg`, `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`: don't edit them. `components/brand/logo.tsx` is the inline SVG (`variant="horizontal" | "vertical" | "mark"`, theme colours; `height` below 24px switches to the favicon mark, hexagon and dot without the bowl). Login and register use the vertical logo.
- Clear space: 0.25 × mark height.

## Architecture

App Router frontend for a separate Django backend. Each spec in `.claude/specs/` holds the full detail of its feature; this section keeps the rules that cut across them.

### Env

`API_BASE_URL` and `SITE_URL`, Zod-validated in `lib/env-core.ts` (trailing slash stripped; imported only by `proxy.ts` and `next.config.ts`, so bad values stop dev and build at startup). All app code imports `lib/env.ts` (`server-only` + re-export). Never hard-code the backend URL or read `process.env` directly. Production builds must set `SITE_URL` to the real domain.

### Backend API client

`lib/api-client.ts` (server-only, axios, 10 s timeout): `api.get/post/put/patch/delete<T>(path, { auth, body?, params? })`. Paths start and end with `/` and never carry a query string (use `params`).

- `auth: "public"` never reads cookies, so it's safe inside `"use cache"`. `auth: "student"` sends the `access` cookie (missing → a 401 `ApiError` with no request) and must sit inside `<Suspense>`.
- Failures throw `ApiError` (`kind`: `http`/`network`/`invalid_response`, `status`, `body`, `nonJson`, `timedOut`), never carrying tokens, headers or request bodies. `apiRequestWithStatus()` also returns the 2xx status.
- `proxy.ts` can't import server-only modules, so its refresh uses its own `fetch`.

### Student API proxy

Browser code never calls Django directly. It calls `app/api/student/[...path]/route.ts` (paths without a trailing slash), which forwards in student mode and returns Django's status and JSON unchanged.

| Browser path | Methods |
|---|---|
| `/api/student/schedule`, `/api/student/availability` | GET |
| `/api/student/classes`, `/api/student/trial-lessons` | GET, POST |
| `/api/student/classes/{id}`, `/api/student/trial-lessons/{id}` | GET, PATCH, DELETE |
| `/api/student/reviews` | POST |
| `/api/student/reviews/me` | GET, PATCH, DELETE |

- Other paths → 404, other methods → 405 with `Allow`, without calling the backend. Edits use PATCH only.
- POST, PATCH and DELETE need an `Origin` matching `SITE_URL` (else 403); invalid JSON → 400. Only the method, path, JSON body and auth header reach Django.
- Non-JSON errors → same status with a generic `{detail}`; network failures → 502 (timeout 504); invalid 2xx → 502; else 500. Every response is `Cache-Control: no-store`.

### Backend errors

Forms show backend errors through `NormalizedError` (`kind`, `status`, `fieldErrors`, `formErrors`):

- `lib/drf-errors.ts` (shared): the type, `normalizeDrfBody()`, `formErrorMessage()`, `hasErrorMessage()` (e.g. for "This timeslot is already booked."). A string `detail` wins over SimpleJWT's `code` and `messages`.
- `lib/api-errors.ts` (server-only): `normalizeApiError(error)`, returned by server actions; non-`ApiError` throws get the generic message, never their own text.
- `lib/form-errors.ts`: `applyServerErrors(form, error, { fields, rename? })` sets field messages and puts the rest on `root.server`, joined with `\n` (render with `whitespace-pre-line`).
- Form pattern (from `app/login/login-form.tsx`): react-hook-form with a Zod schema shared with the action, `Field`/`FieldError` from `components/ui/field.tsx`, a `role="alert"` form message above the submit button. A 401 from JWT create always shows "Invalid username or password.".

### Auth flow (JWT in httpOnly cookies)

Tokens never reach client JS.

1. `login()` (`app/login/actions.ts`) posts the credentials, stores `access` (270 s) and `refresh` (1 day) as httpOnly, `sameSite: lax` cookies, and redirects to `safeReturnPath(next)` (`lib/return-path.ts`: same-site paths only; else, `/login` or `/register` → `/dashboard`). The form reads `next` at submit time so `/login` stays static.
2. `proxy.ts` runs on pages and `/api/` (its matcher skips static files and paths with an extension). It first 308-redirects any `/subjects/…` path with uppercase letters to lowercase. With no `access` but a `refresh`, it refreshes and sets the new `access` on the forwarded request and the response; if that fails it deletes both cookies, and `/api/` requests get 401 `{"detail": "Your session has expired. Log in again."}`.
3. Route protection: "logged in" means an `access` cookie or a refresh that just succeeded. Guests on `/dashboard`, `/account`, `/classes`, `/trial-lesson` or `/review` (whole segments, so `/reviews` stays public) → `/login?next=<path + query>`. Logged-in users on `/login` or `/register` → `/dashboard`.
4. `logout()` deletes both cookies and redirects to `/` (no backend call); the header form posts it and clears the TanStack Query cache.
5. `app/api/session/end/route.ts` (POST, same-origin) deletes both cookies when the student access guard ends a session.

Server actions post to the current URL, so on a student route whose cookies are already gone, logout gets the proxy's login redirect instead of running (the user is logged out anyway). Keep cookie names and options consistent across these files.

**Registration doesn't log in.** `register()` (`app/register/actions.ts`) posts `POST /auth/users/`, sets no cookies and redirects to `/login?registered=1&username=…` (plus a safe `next`, never the password). The login form then shows a success notice, prefills the username and focuses the password.

**Phone field** (`app/register/phone-field.tsx`, `country-combobox.tsx`, register route only): `react-phone-number-input` with `/max` metadata and bundled flags (never the flag CDN or its `style.css`), sending E.164. The country combobox (Base UI) searches name, ISO code and calling code. The default country comes from the browser time zone (`countries-and-timezones`), else the first `navigator.languages` region; no geo-IP. Digits typed with no country and no leading `+` stay a draft until a country is chosen. Keep `libphonenumber-js` updated.

### Student access guard

- `studentFetch<T>(path, { method, body, signal })` (`lib/student-api.ts`, Client Components) is the only browser fetch for `/api/student/…`. It resolves the JSON (`undefined` for 204) and throws `StudentApiError` (`kind`, `status`, `method`, `normalized`, safe `message`) except on 401.
- **401:** it calls `endStudentSession()` and never settles (no error flash): POST `/api/session/end` (cookies first, or the proxy would bounce `/login` back), clear the query cache, then load `/login?expired=1&next=…`, which says "Your session has expired. Log in again.".
- **403 on a read** (GET, or any student-mode `ApiError` in a Server Component): render `StudentAccountNeeded` with Log out and Home. A 403 from PATCH or DELETE is a locked trial lesson.
- `studentAccessFallback(error)` returns that element or `null`. Server Components: `catch (e) { const f = studentAccessFallback(e); if (f) return f; throw e }`. `isSessionError()` and `isNoStudentProfileError()` are in `lib/student-access.ts`.

### Data and caching rules

- **Subjects:** `getSubjects()` (`lib/subjects.ts`) is the only reader of `GET /subjects/`: `"use cache"` + `cacheLife("hours")`, public, Zod-checked. On failure it throws "Couldn't fetch subjects from API_BASE_URL. Is the backend running?", never returns an error value. `/subjects/[slug]` finds its subject in that list (never `GET /subjects/{slug}/`); `generateStaticParams` throws on an empty list; unknown slug → `notFound()`.
- **Error boundaries, not try/catch:** pages catch data failures with `catchError` boundaries (`SubjectsErrorBoundary`, `ReviewsErrorBoundary`, `AccountErrorBoundary`), so a failed prerender fails the build and a failed revalidation keeps the old page. The only `try/catch` around `getSubjects()` is in the subject page's `generateMetadata`.
- **Local times render only on the client:** the server doesn't know the zone. Pages that show them (dashboard, pickers, booking forms) are static shells that read the zone with `useSyncExternalStore` (`null` on the server) and take "now" once after mount (`useState`), never `new Date()` during prerender.
- **Query keys** (TanStack Query): `scheduleQueryKey` (`["schedule"]`), `weeklyClassQueryKey(id)`, `trialLessonQueryKey(id)` (`lib/schedule.ts`), `availabilityQueryKey` (`lib/availability.ts`, `staleTime: 0`), `myReviewQueryKey` (`lib/my-review.ts`, 404 → `null`). Zod checks run backend times through the `lib/time-zone.ts` parsers, so bad values fail the query instead of the render.
- **After a mutation**, invalidate schedule and availability (and the item's key) with `refetchType: "none"` before navigating away, so the still-mounted picker doesn't flash the new booking as "mine". On the dashboard (delete, cancel) update the cached schedule and refetch it now.
- **"This timeslot is already booked."** (`SLOT_TAKEN_MESSAGE`): show the warning notice above the picker and refetch availability; the picker then clears the slot itself (`onChange(null)`).
- **`<Activity>`:** with Cache Components, pages left behind are hidden, not unmounted (`node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`). After a successful save, a `useLayoutEffect` cleanup resets the mutation, double-submit ref and values, so returning never finds "Saving…". Unsaved drafts are kept.
- **Query failures:** an initial failure shows the `SubjectsPanel` error with Try again → `refetch()`; a failed background refetch keeps the data already shown.
- **Mutations:** `studentFetch` through a TanStack mutation, a ref guard against double submits, the form disabled until navigation, then a toast.
- **Reviews list:** `getReviewsPage(page)` (`lib/reviews.ts`) is **not cached**: `await connection()` marks it request-time and React `cache()` dedupes per request; 404 → `null`. It's read inside `<Suspense>`, so the rest of `/` and `/reviews` stays prerendered. After a review change, `refreshAfterReviewChange()` (`app/review/actions.ts`) clears the browser's back/forward copies.

### Features

Details live in each spec; these are the key files and the decisions later work must keep.

**Public pages**
- Home (`app/page.tsx`, spec 18): prerendered except the reviews section. Subjects through `SubjectList` (`app/subjects/subject-list.tsx`, shared with `/subjects`, `headingLevel="h3"`) inside its own `SubjectsErrorBoundary`, so the rest stays up. Booking links carry no `?subject=`. Credentials appear once in the hero (the footer lists them on every page).
- Subject cards list offerings from `subjectOfferings(levels)` (`lib/subject-offerings.ts`, fixed labels per level code, not backend data) as a check list below the level badges, never pills. Shared helpers: `formatUsd()`, `LevelBadges`, `FreeTrialNote`.
- `/subjects` shows the inline error panel only when no cached list exists (Try again → `retry()`). `/subjects/[slug]` uses `SubjectsErrorBoundary standalone`; slugs added later render on first request.
- `SubjectsPanel` is the shared frame for inline empty and error panels across the app.

**SEO** (spec 19)
- The root layout sets `metadataBase` from `SITE_URL`, the title template, description, `openGraph` and `twitter: { card: "summary_large_image" }`. Twitter tags are never set per page.
- `publicPageMetadata({ title, description, path, absoluteTitle? })` (`lib/site-metadata.ts`) sets title, description, canonical and `openGraph`. A page's `openGraph` replaces the layout's, so it lists `/opengraph-image` itself. `subjectDescription()` makes a one-line description of at most 160 characters.
- `app/sitemap.ts` lists `/`, `/subjects`, `/reviews` and every subject. `app/robots.ts` disallows `/api/`, the student routes and `/review/` (with the slash, so `/reviews` isn't blocked). `/login` and `/register` are `noindex, follow`, not disallowed.

**Account** (`app/account/`, spec 20)
- `getAccount()` (server-only, never cached) inside `<Suspense>`: username, email, name and phone, read-only, then "To change these details, ask your tutor.". Admin accounts get 200 with `phone_number: null`: no phone row, not the 403 state.
- 401 and 403 go through `studentAccessFallback()`, replacing the whole page; other failures go to `AccountErrorBoundary` (Try again → `retry()`), never `app/error.tsx`.

**Dashboard** (`app/dashboard/`, spec 21)
- A static shell; the schedule loads in the browser. `WeekGrid` from `lg` (96px per hour, keep it compact), `DayList` below. `TrialLessonCard` sits above both, `OwnReviewCard` below the schedule (and below its error panel) with its own query and error panel.
- A schedule 403 renders the guard's state with no shell (it has its own `h1`); a review 403 renders nothing.
- Edit links and delete buttons are named for the item ("Edit <subject>, <local weekday> <time>"); on the grid the subject link stretches over the block, with a 24px trash button in its corner. Edit, delete and cancel controls are 44px elsewhere.
- `DeleteClassDialog`, `CancelTrialDialog` (held by `ScheduleView`) and `DeleteReviewDialog` (held by `OwnReviewCard` and `/review/new`): initial focus on the keep button, a solid destructive confirm, no closing while pending, errors in a `role="alert"`. A 404 counts as done, with an info toast. Focus returns to the opener, or to the nearest heading once the item is gone.

**Availability and pickers** (specs 22–24)
- `lib/availability.ts` is the only place the availability rules live: `useWeeklyAvailability({ ownSlot })` and `useTrialAvailability({ ownStartsAt })` return `{ query, slotAvailability }`, with states `free`, `taken`, `mine` and `own` (the booking being edited, selectable).
- `WeeklySlotPicker` and `TrialSlotPicker` (`components/slot-picker/`) are controlled, UTC-only and never fetch: the page passes `slotAvailability` (`null` = loading) and handles query errors. Day or date tabs, slots grouped by part of the day, 4 per row or 6 from `lg`, one roving tab stop.
- The trial window is every full UTC hour from now + 24 hours for 14 days; the own hour when editing is offered inside the lead time while it's in the future. Clock-change duplicates are labelled with `formatUtcOffset()`.

**Booking forms** (specs 25–29)
- `WeeklyClassForm` (`app/classes/`) and `TrialLessonForm` (`app/trial-lesson/`), each shared by the new and edit pages inside `BookingShell`, where a 403 from any watched query replaces the page. Shared parts are in `app/classes/booking-form-parts.tsx` and `app/classes/schema.ts`.
- `?subject=<slug>` is read once after mount through `lib/use-location-search.ts`. The level list follows the subject (auto-picked when there's one). The backend's weekly `day`/`time` errors are renamed onto `slot`.
- Edit pages await `params` inside `<Suspense>`, show not-found for ids not matching `^[1-9]\d*$` with no request, load the item in the browser (404 → not-found state), prefill against the current subject list, and keep the own slot selectable.
- `/trial-lesson/new` shows the form, or `TrialStatus` for an existing trial ("upcoming" or "past"). After booking, the form calls `onBooked` (`useOnTrialBooked()` context) and the page shows the "booked" status.

**Trial lesson locked** (spec 31)
- `trialLessonLockReason(trial, now)` (`lib/schedule.ts`) → `"completed"` (wins), `"started"`, `"past"` or `null`, with "now" taken once per page load.
- Locked cards show a warning badge with a lock icon and no actions. A 403 from PATCH or DELETE shows `TrialLockedNotice` with `TRIAL_LOCKED_MESSAGE`, never the backend's text.

**Reviews** (specs 32–36)
- `/reviews` is paginated (`?page=N`, page 1 is plain `/reviews`; invalid or past the last → `notFound()`), with per-page title and canonical. The home page shows page 1's newest three and hides the section when there are none. `created_at` shows as month and year, formatted on the server in UTC. No average rating or count anywhere.
- `/review/new` and `/review/edit` (no id, like the backend's `me`) are static shells in `ReviewShell` and share `ReviewForm`: star `RadioGroup` (`StarRatingInput`), comment with a live "n / 1000" counter counted after trimming, and an approval note. `/review/new` with an existing review shows it with Edit and Delete; `/review/edit` with none shows "You haven't written a review yet.".
- `REVIEW_EXISTS_MESSAGE` (400) and a 404 from PATCH refetch `myReviewQueryKey`, so the page switches state. Saves write the response into `myReviewQueryKey`; a delete sets it to `null`.

### Time zones

`lib/time-zone.ts` (pure) holds every UTC ↔ local conversion and format. Callers pass the IANA zone and "now"; `getBrowserTimeZone()` is client-only.

- `weeklySlotGrid()` (168 UTC slots) and `trialSlotList()` are the base for pickers and the schedule, never local input, so half-hour zones still get every slot.
- Local → UTC returns a `kind` (`ok`, `ambiguous`, `nonexistent`, `not-full-hour`); nothing is silently shifted.
- Formatters: `weeklyTimeZoneNote()` (the daylight-saving sentence only when the zone observes it), `formatUtcOffset()` ("GMT+1"), `formatWeekday()`, `formatLocalDate()` ("Thu 29 Oct"), `formatTrialDateTime()`.
- Parsers throw `TimeValueError`; `parseStartsAt` accepts full hours only, `parseUtcInstant` any instant. Never show `day_display` (it's the UTC weekday).

### UI stack

- **shadcn/ui** `base-vega` style on `@base-ui/react` (not Radix): `npx shadcn add <name>` → `components/ui/`, restyled to the tokens. Dialogs use Base UI Dialog (not AlertDialog), backdrop `foreground` at 20%.
- **Tailwind CSS v4**, CSS-first in `app/globals.css` (no `tailwind.config`); dark mode via the `.dark` class. `cn()` from `lib/utils.ts`. Icons: `lucide-react`.
- **Theme:** `next-themes` (class strategy, default `system`). Its dev-only "Encountered a script tag…" warning is harmless: don't replace the library.
- **TanStack Query** (`components/query-provider.tsx`): no retry on 4xx except 408 and 429, else at most 2; mutations never retry; `staleTime` 30 s.
- **Toasts:** import `toast` from `@/components/ui/sonner`, never `sonner`; never add another `<Toaster />`.
- **App shell** in the root layout: skip link, `SiteHeader`, `<main id="main-content">` (pages never add their own), `SiteFooter`. Only the header nav reads the `access` cookie, inside `<Suspense>`.
- **Route fallbacks:** app-level `not-found.tsx`, `error.tsx` (shows only the `digest`), `global-error.tsx` and a static `loading.tsx` (no pulse or spinner).
- **Hex lattice:** `components/brand/hex-lattice.tsx`, static by default; `drawIn` (hero only) is a CSS stroke animation.
- Other shared components in `components/ui/`: `dropdown-menu`, `combobox`, `tabs` (active tab marked by fill, weight and a primary rule), `radio-group` (`RadioCard` is a whole card as one radio; `RadioStar` a bare 44px icon radio), `textarea` and `field`. The password show/hide input is `components/password-input.tsx`, shared by login and register.
- Zustand is installed but has no stores yet. Path alias `@/*` → repo root.

## Spec roadmap

Specs live in `.claude/specs/<NN>-<slug>.md`, created with `/create-spec <NN> <name>`. Build them in order. When a spec changes something described elsewhere in CLAUDE.md, update that section as part of the spec.

| #  | Spec | Responsibility | Depends on | Status |
|----|------|----------------|------------|--------|
| 01 | project-setup | Env files and validated env module, `.gitignore`, package name and engines, README, scaffold cleanup | — | Implemented |
| 02 | session-token-refresh | `proxy.ts` refreshes an expired `access` cookie, clearing both on failure | — | Implemented |
| 03 | backend-api-client | Server-only HTTP client with JWT auth and trailing-slash paths | 01 | Implemented |
| 04 | drf-error-handling | Normalize DRF errors and map them onto react-hook-form | 03 | Implemented |
| 05 | student-api-proxy | Route handler forwarding student endpoints with the cookie's JWT | 03 | Implemented |
| 06 | time-zone-helpers | UTC ↔ local helpers for weekly slots and `starts_at`, plus formatting | — | Implemented |
| 07 | route-protection | Guests on student routes → `/login`; logged-in users off `/login` and `/register` | 02 | Implemented |
| 08 | design-theme | Theme tokens, fonts, restyled shadcn components, `next-themes` | — | Implemented |
| 09 | query-provider | TanStack Query provider with shared defaults and the app-wide toaster | 08 | Implemented |
| 10 | app-shell-navigation | Header, nav, theme toggle, footer, title template | 08 | Implemented |
| 11 | route-fallback-states | App-level loading, error, not-found and global-error pages | 08, 10 | Implemented |
| 12 | logout | Logout action from the header | 10 | Implemented |
| 13 | login-page | `/login` form | 04, 07, 10 | Implemented |
| 14 | register-page | `/register` form with phone validation | 04, 07, 09, 10, 13 | Implemented |
| 15 | student-access-guard | Shared 401 and 403 handling for student endpoints | 05, 09 | Implemented |
| 16 | subjects-list-page | Public `/subjects` | 03, 10 | Implemented |
| 17 | subject-detail-page | Public `/subjects/[slug]` with booking CTAs | 11, 16 | Implemented |
| 18 | home-page | Public landing page | 16 | Implemented |
| 19 | public-seo-metadata | Page metadata, Open Graph, sitemap, robots | 01, 16, 17, 18 | Implemented |
| 20 | account-page | Read-only `/account` | 15 | Implemented |
| 21 | student-dashboard | `/dashboard` schedule, trial lesson and weekly cost in local time | 06, 09, 15 | Implemented |
| 22 | availability-query | Availability query and blocked-slot lookups | 05, 06, 09 | Implemented |
| 23 | weekly-slot-picker | Weekday + hour picker returning UTC `day` + `time` | 22 | Implemented |
| 24 | trial-slot-picker | Date + hour picker returning UTC `starts_at` | 22 | Implemented |
| 25 | book-weekly-class | `/classes/new` | 04, 09, 21, 23 | Implemented |
| 26 | edit-weekly-class | `/classes/[id]/edit` | 09, 25 | Implemented |
| 27 | delete-weekly-class | Delete a weekly class from the dashboard | 09, 21 | Implemented |
| 28 | book-trial-lesson | `/trial-lesson/new`, or the existing trial lesson | 04, 09, 21, 24 | Implemented |
| 29 | edit-trial-lesson | `/trial-lesson/[id]/edit` | 09, 28 | Implemented |
| 30 | cancel-trial-lesson | Cancel the trial lesson from the dashboard | 09, 21 | Implemented |
| 31 | trial-lesson-locked-state | Locked badge, line and notice for a started or completed trial lesson | 09, 29, 30 | Implemented |
| 32 | reviews-data | Review data plumbing, proxy paths and the `/review` route | 03, 05, 07, 09, 15 | Implemented |
| 33 | public-reviews | `/reviews`, the home reviews section, nav, sitemap and robots | 18, 19, 32 | Implemented |
| 34 | write-review | `/review/new` and the dashboard's `OwnReviewCard` | 04, 21, 32 | Implemented |
| 35 | edit-review | `/review/edit` and the card's Edit link | 34 | Implemented |
| 36 | delete-review | Delete the review from the dashboard and `/review/new` | 34 | Implemented |

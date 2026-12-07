"use client"

import { useLayoutEffect, useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { CloudOffIcon } from "lucide-react"

import { OwnReviewDetails } from "@/app/dashboard/own-review-card"
import { SubjectsPanel } from "@/app/subjects/subjects-panel"
import { routeActionClass } from "@/components/route-state"
import { Button, buttonVariants } from "@/components/ui/button"
import { myReviewQueryOptions, type MyReview } from "@/lib/my-review"
import { isNoStudentProfileError } from "@/lib/student-access"
import { cn } from "@/lib/utils"
import { ReviewForm } from "../review-form"

// Spec 34. One review per student, and the public "Write a review" link
// can't know who has one, so the student's own review decides: the review
// if there is one, otherwise the form
export function WriteReview() {
  const query = useQuery(myReviewQueryOptions())

  // Set by a successful submit, so the form (still "Submitting…") stays
  // through the navigation to the dashboard instead of the cache write
  // flashing the existing-review state. Cleared when the page is hidden
  // (React's <Activity>, as Next keeps pages left behind), so a later visit
  // shows the review from the cache. An unsaved draft is kept
  const [submitted, setSubmitted] = useState(false)
  useLayoutEffect(() => () => setSubmitted(false), [])

  if (submitted || query.data === null) {
    return <ReviewForm onSubmitted={() => setSubmitted(true)} />
  }

  // A refetch that fails keeps the review already shown
  if (query.data) return <ExistingReview review={query.data} />

  if (query.isError) {
    // ReviewShell replaces the page on a 403. studentFetch never surfaces a
    // 401: the query stays pending while the session ends
    if (isNoStudentProfileError(query.error)) return null

    return (
      <div className="max-w-[65ch]">
        <SubjectsPanel
          role="alert"
          icon={<CloudOffIcon aria-hidden className="size-5 shrink-0" />}
          heading="Your review couldn't be loaded"
        >
          <p>Please try again in a moment.</p>
        </SubjectsPanel>
        <div className="mt-4">
          <Button
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className={routeActionClass}
          >
            Try again
          </Button>
        </div>
      </div>
    )
  }

  // Static on purpose: CLAUDE.md › Design › Motion allows no pulse
  return (
    <div role="status">
      <span className="sr-only">Loading…</span>
      <div aria-hidden className="h-96 max-w-[65ch] rounded-lg bg-muted" />
    </div>
  )
}

// Not an error: the student is shown the review they already wrote. Its
// Edit link arrives with spec 35
function ExistingReview({ review }: { review: MyReview }) {
  return (
    <div className="flex max-w-[65ch] flex-col gap-6">
      <div>
        <h2 className="text-xl">You&apos;ve already written a review.</h2>
        <p className="mt-1 text-muted-foreground">
          Each student can write one review of Science Nest.
        </p>
      </div>

      <OwnReviewDetails review={review} />

      <div>
        <Link
          href="/dashboard"
          className={cn(buttonVariants(), routeActionClass, "w-full sm:w-auto")}
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  )
}

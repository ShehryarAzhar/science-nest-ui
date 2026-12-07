"use client"

import { useLayoutEffect, useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { useDeleteReviewDialog } from "@/app/dashboard/delete-review-dialog"
import { OwnReviewDetails } from "@/app/dashboard/own-review-card"
import { routeActionClass } from "@/components/route-state"
import { Button, buttonVariants } from "@/components/ui/button"
import { myReviewQueryOptions, type MyReview } from "@/lib/my-review"
import { isNoStudentProfileError } from "@/lib/student-access"
import { cn } from "@/lib/utils"
import { ReviewForm } from "../review-form"
import { ReviewLoadError, ReviewLoading } from "../review-states"

// Spec 34. One review per student, and the public "Write a review" link
// can't know who has one, so the student's own review decides: the review
// if there is one, otherwise the form
export function WriteReview() {
  const query = useQuery(myReviewQueryOptions())

  // Held here, not in ExistingReview: a delete swaps that state for the form
  // while the dialog is still fading out. Once the review is gone, focus
  // goes to the form's first star (the rating group's tab stop). Found
  // through the group's aria-labelledby: ChoiceGroup gives its legend an id,
  // not the group itself
  const deleteDialog = useDeleteReviewDialog(query.data, () =>
    document.querySelector<HTMLElement>(
      '[role="radiogroup"][aria-labelledby="rating-legend"] [role="radio"]',
    ),
  )

  // Set by a successful submit, so the form (still "Submitting…") stays
  // through the navigation to the dashboard instead of the cache write
  // flashing the existing-review state. Cleared when the page is hidden
  // (React's <Activity>, as Next keeps pages left behind), so a later visit
  // shows the review from the cache. An unsaved draft is kept
  const [submitted, setSubmitted] = useState(false)
  useLayoutEffect(() => () => setSubmitted(false), [])

  if (submitted || query.data === null) {
    return (
      <>
        <ReviewForm onSubmitted={() => setSubmitted(true)} />
        {deleteDialog.dialog}
      </>
    )
  }

  // A refetch that fails keeps the review already shown
  if (query.data) {
    const review = query.data
    return (
      <>
        <ExistingReview
          review={review}
          onDelete={(element) => deleteDialog.openDialog(review, element)}
        />
        {deleteDialog.dialog}
      </>
    )
  }

  if (query.isError) {
    // ReviewShell replaces the page on a 403. studentFetch never surfaces a
    // 401: the query stays pending while the session ends
    if (isNoStudentProfileError(query.error)) return null

    return (
      <ReviewLoadError
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    )
  }

  return <ReviewLoading />
}

const actionClass = cn(routeActionClass, "w-full sm:w-auto")

// Not an error: the student is shown the review they already wrote, with a
// way to edit (spec 35) or delete it (spec 36). Both sit with the page's
// actions, not in the card, which stays free of the dashboard's actions
function ExistingReview({
  review,
  onDelete,
}: {
  review: MyReview
  onDelete: (opener: HTMLElement) => void
}) {
  return (
    <div className="flex max-w-[65ch] flex-col gap-6">
      <div>
        <h2 className="text-xl">You&apos;ve already written a review.</h2>
        <p className="mt-1 text-muted-foreground">
          Each student can write one review of Science Nest.
        </p>
      </div>

      <OwnReviewDetails review={review} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/dashboard" className={cn(buttonVariants(), actionClass)}>
          Go to dashboard
        </Link>
        <Link
          href="/review/edit"
          className={cn(buttonVariants({ variant: "outline" }), actionClass)}
        >
          Edit review
        </Link>
        <Button
          variant="destructive-soft"
          aria-haspopup="dialog"
          onClick={(event) => onDelete(event.currentTarget)}
          className={actionClass}
        >
          Delete review
        </Button>
      </div>
    </div>
  )
}

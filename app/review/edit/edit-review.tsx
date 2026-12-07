"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { routeActionClass } from "@/components/route-state"
import { buttonVariants } from "@/components/ui/button"
import { myReviewQueryOptions } from "@/lib/my-review"
import { isNoStudentProfileError } from "@/lib/student-access"
import { cn } from "@/lib/utils"
import { ReviewForm } from "../review-form"
import { ReviewLoadError, ReviewLoading } from "../review-states"

// Spec 35. The form mounts once the review has loaded and is filled from it
// then; a background refetch never resets it. A review deleted elsewhere
// (a refetch, or the PATCH's 404) switches to the no-review state
export function EditReview() {
  const query = useQuery(myReviewQueryOptions())

  // A refetch that fails keeps the review already shown
  if (query.data) return <ReviewForm editing={query.data} />

  if (query.data === null) return <NoReview />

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

// Not an error: there's nothing to edit yet, so the next step is writing one
function NoReview() {
  return (
    <div className="flex max-w-[65ch] flex-col gap-6">
      <div>
        <h2 className="text-xl">You haven&apos;t written a review yet.</h2>
        <p className="mt-1 text-muted-foreground">
          Write one to share how your lessons are going.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/review/new" className={cn(buttonVariants(), actionClass)}>
          Write a review
        </Link>
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "outline" }), actionClass)}
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  )
}

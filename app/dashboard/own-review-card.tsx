"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  CheckIcon,
  ClockIcon,
  CloudOffIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"

import { StarRating } from "@/app/reviews/star-rating"
import { SubjectsPanel } from "@/app/subjects/subjects-panel"
import { routeActionClass } from "@/components/route-state"
import { Button, buttonVariants } from "@/components/ui/button"
import { myReviewQueryOptions, type MyReview } from "@/lib/my-review"
import { isNoStudentProfileError } from "@/lib/student-access"
import { cn } from "@/lib/utils"
import { useDeleteReviewDialog } from "./delete-review-dialog"

// The student's own review (spec 34): on the dashboard under the schedule,
// and on /review/new when they already have one. On the dashboard its
// `actions` hold the Edit link (spec 35) and Delete (spec 36)

// Approval status. Never warning: waiting for approval isn't a problem
export function ReviewStatusBadge({ approved }: { approved: boolean }) {
  return approved ? (
    <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-success px-2.5 py-0.5 text-sm font-semibold text-success-foreground">
      <CheckIcon aria-hidden className="size-3.5 shrink-0" />
      Published
    </p>
  ) : (
    <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary px-2.5 py-0.5 text-sm font-semibold text-secondary-foreground">
      <ClockIcon aria-hidden className="size-3.5 shrink-0" />
      Waiting for approval
    </p>
  )
}

// The review itself, with the eosin rule that marks what's "yours", like
// the Free trial card. No heading of its own: the dashboard section's and
// the review page's status heading come before it
export function OwnReviewDetails({
  review,
  actions,
}: {
  review: MyReview
  actions?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-border border-l-4 border-l-eosin bg-card p-4 md:p-6">
      <ReviewStatusBadge approved={review.approved} />
      <StarRating rating={review.rating} className="mt-3" />
      <p className="mt-3 max-w-[65ch] whitespace-pre-line">{review.comment}</p>
      {actions && (
        <div className="mt-4 flex flex-wrap gap-x-6 border-t border-border pt-2">
          {actions}
        </div>
      )}
    </div>
  )
}

// The dashboard card's Edit link (spec 35), a 44px touch target like the
// Free trial card's
function EditReviewLink() {
  return (
    <Link
      href="/review/edit"
      aria-label="Edit your review"
      className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 font-semibold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <PencilIcon aria-hidden className="size-4" />
      Edit
    </Link>
  )
}

// The card's Delete control (spec 36), beside Edit and styled like the day
// list's Delete; opens the card's confirm dialog
function DeleteReviewButton({
  onDelete,
}: {
  onDelete: (opener: HTMLElement) => void
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label="Delete your review"
      onClick={(event) => onDelete(event.currentTarget)}
      className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 font-semibold text-destructive outline-none hover:underline focus-visible:ring-3 focus-visible:ring-destructive/40"
    >
      <Trash2Icon aria-hidden className="size-4" />
      Delete
    </button>
  )
}

// Read separately from the schedule, so a failure here never hides it
export function OwnReviewCard({ className }: { className?: string }) {
  const query = useQuery(myReviewQueryOptions())

  // The delete dialog (spec 36) lives here, not in ScheduleView: the card
  // also renders under the schedule's error panel. Once the review is gone,
  // focus goes to the card's heading
  const deleteDialog = useDeleteReviewDialog(query.data, () =>
    document.getElementById("own-review-heading"),
  )

  // The schedule's own 403 already replaces the page for admin accounts
  if (query.isError && isNoStudentProfileError(query.error)) return null

  let body: ReactNode
  if (query.data) {
    // A refetch that fails keeps the review already shown
    const review = query.data
    body = (
      <OwnReviewDetails
        review={review}
        actions={
          <>
            <EditReviewLink />
            <DeleteReviewButton
              onDelete={(element) => deleteDialog.openDialog(review, element)}
            />
          </>
        }
      />
    )
  } else if (query.data === null) {
    body = (
      <div className="rounded-lg border border-border bg-card p-4 md:p-6">
        <p>Share how your lessons are going.</p>
        <Link
          href="/review/new"
          className={cn(
            buttonVariants({ variant: "outline" }),
            routeActionClass,
            "mt-4",
          )}
        >
          Write a review
        </Link>
      </div>
    )
  } else if (query.isError) {
    body = (
      <>
        <SubjectsPanel
          role="alert"
          headingLevel="h3"
          icon={<CloudOffIcon aria-hidden className="size-5 shrink-0" />}
          heading="Your review couldn't be loaded"
        >
          <p>Please try again in a moment.</p>
        </SubjectsPanel>
        <Button
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className={cn(routeActionClass, "mt-4")}
        >
          Try again
        </Button>
      </>
    )
  } else {
    // Static on purpose: CLAUDE.md › Design › Motion allows no pulse
    body = (
      <div role="status">
        <span className="sr-only">Loading your review…</span>
        <div aria-hidden className="h-32 rounded-lg bg-muted" />
      </div>
    )
  }

  return (
    <section aria-labelledby="own-review-heading" className={className}>
      <h2
        id="own-review-heading"
        tabIndex={-1}
        className="text-xl outline-none"
      >
        Your review
      </h2>
      <div className="mt-4 max-w-3xl">{body}</div>
      {/* Outside the branches, so it outlives the switch to the empty state
          while it fades */}
      {deleteDialog.dialog}
    </section>
  )
}

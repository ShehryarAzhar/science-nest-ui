import { MessageSquareTextIcon } from "lucide-react"

import type { PublicReview } from "@/lib/reviews"
import { SubjectsPanel } from "@/app/subjects/subjects-panel"
import { cn } from "@/lib/utils"
import { ReviewCard } from "./review-card"

// While the list streams in. Static on purpose: Design › Motion allows no
// pulse
export function ReviewListLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading reviews…</span>
      <div aria-hidden className="h-64 max-w-[65ch] rounded-lg bg-muted" />
    </div>
  )
}

// Approved reviews, newest first (the backend's order, never re-sorted), as
// the caller read them with getReviewsPage(). Shared by /reviews (one page, a
// single readable column) and the home page (the newest few, a grid)
export function ReviewList({
  reviews,
  headingLevel = "h2",
  layout = "list",
}: {
  reviews: PublicReview[]
  headingLevel?: "h2" | "h3"
  layout?: "list" | "grid"
}) {
  if (reviews.length === 0) {
    return (
      <SubjectsPanel
        icon={<MessageSquareTextIcon aria-hidden className="size-5 shrink-0" />}
        heading="No reviews yet"
        headingLevel={headingLevel}
      >
        <p>Be the first to share how your lessons are going.</p>
      </SubjectsPanel>
    )
  }

  return (
    <ul
      className={cn(
        "grid grid-cols-1 gap-4 md:gap-6",
        layout === "grid" ? "lg:grid-cols-3" : "max-w-[65ch]",
      )}
    >
      {reviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          headingLevel={headingLevel}
        />
      ))}
    </ul>
  )
}

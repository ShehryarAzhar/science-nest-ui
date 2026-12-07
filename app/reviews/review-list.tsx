import { MessageSquareTextIcon } from "lucide-react"

import { getReviews } from "@/lib/reviews"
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

// Approved reviews, newest first (the backend's order, never re-sorted).
// Shared by /reviews (all, a single readable column) and the home page (the
// newest few, a grid). getReviews() throws on failure; the caller's
// ReviewsErrorBoundary turns that into an inline panel. Read per request, so
// callers wrap it in <Suspense>
export async function ReviewList({
  limit,
  headingLevel = "h2",
  layout = "list",
}: {
  limit?: number
  headingLevel?: "h2" | "h3"
  layout?: "list" | "grid"
}) {
  const reviews = await getReviews()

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
      {reviews.slice(0, limit).map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          headingLevel={headingLevel}
        />
      ))}
    </ul>
  )
}

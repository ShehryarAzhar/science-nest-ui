import type { PublicReview } from "@/lib/reviews"
import { parseUtcInstant } from "@/lib/time-zone"
import { StarRating } from "./star-rating"

// Month precision on a static page: formatted on the server in UTC, so the
// visitor's zone never matters and no "now" is read
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

function formatReviewMonth(createdAt: string) {
  return MONTH_FORMAT.format(parseUtcInstant(createdAt))
}

// One approved review. The heading is visually hidden so the visible order
// stays stars, comment, byline (Design › Reviews) while screen-reader users
// can still move between reviews by heading. The comment is plain text:
// React escapes it, line breaks are kept, and long words wrap in the card
export function ReviewCard({
  review,
  headingLevel: Heading = "h2",
}: {
  review: PublicReview
  headingLevel?: "h2" | "h3"
}) {
  const { rating, comment, reviewer_name, created_at } = review

  return (
    <li className="min-w-0">
      <article className="flex h-full flex-col gap-3 rounded-lg border border-border bg-card p-4 md:p-6">
        <Heading className="sr-only">Review by {reviewer_name}</Heading>
        <StarRating rating={rating} />
        <p className="max-w-[65ch] whitespace-pre-line wrap-anywhere">
          {comment}
        </p>
        <p className="mt-auto text-sm text-muted-foreground">
          {reviewer_name},{" "}
          <time dateTime={created_at}>{formatReviewMonth(created_at)}</time>
        </p>
      </article>
    </li>
  )
}

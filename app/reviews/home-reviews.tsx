import Link from "next/link"

import { getReviewsPage } from "@/lib/reviews"
import { HomeReviewsFrame } from "./home-reviews-frame"
import { ReviewList } from "./review-list"

const HOME_REVIEWS = 3

// The home page's latest reviews: the first page's newest three. With none
// approved yet the whole section is left out
export async function HomeReviews({ className }: { className?: string }) {
  const reviews = (await getReviewsPage(1))?.results ?? []
  if (reviews.length === 0) return null

  return (
    <HomeReviewsFrame className={className}>
      <ReviewList
        reviews={reviews.slice(0, HOME_REVIEWS)}
        headingLevel="h3"
        layout="grid"
      />
      <Link
        href="/reviews"
        className="mt-4 inline-flex h-11 items-center rounded-md text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Read all reviews
      </Link>
    </HomeReviewsFrame>
  )
}

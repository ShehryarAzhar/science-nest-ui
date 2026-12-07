import Link from "next/link"

import { getReviews } from "@/lib/reviews"
import { HomeReviewsFrame } from "./home-reviews-frame"
import { ReviewList } from "./review-list"

// The home page's latest reviews. With none approved yet the whole section
// is left out. ReviewList reads the same cached list again (a cache hit)
export async function HomeReviews({ className }: { className?: string }) {
  const reviews = await getReviews()
  if (reviews.length === 0) return null

  return (
    <HomeReviewsFrame className={className}>
      <ReviewList limit={3} headingLevel="h3" layout="grid" />
      <Link
        href="/reviews"
        className="mt-4 inline-flex h-11 items-center rounded-md text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Read all reviews
      </Link>
    </HomeReviewsFrame>
  )
}

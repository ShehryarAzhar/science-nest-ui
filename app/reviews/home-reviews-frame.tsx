import type { ReactNode } from "react"

// The home page's reviews section and its heading. Shared by the reviews
// themselves and ReviewsErrorBoundary's fallback, so the heading shows with
// reviews or with the error panel, and never alone above an empty list
export function HomeReviewsFrame({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby="reviews-heading" className={className}>
      <h2 id="reviews-heading" className="text-xl md:text-2xl">
        What students say
      </h2>
      <div className="mt-8 md:mt-10">{children}</div>
    </section>
  )
}

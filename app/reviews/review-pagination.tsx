import Link from "next/link"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Page 1 is plain /reviews, so it has one URL (and one canonical)
export function reviewsPageHref(page: number) {
  return page === 1 ? "/reviews" : `/reviews?page=${page}`
}

const linkClass = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 gap-1 px-4 text-base",
)

// Previous and next, with where you are between them. Each side shows only
// when that page exists (the backend's next/previous); the three-column grid
// keeps "Page n of N" centred either way. Hidden when everything fits on one
// page
export function ReviewPagination({
  page,
  pageCount,
  hasPrevious,
  hasNext,
}: {
  page: number
  pageCount: number
  hasPrevious: boolean
  hasNext: boolean
}) {
  if (!hasPrevious && !hasNext) return null

  return (
    <nav
      aria-label="Review pages"
      className="mt-8 grid max-w-[65ch] grid-cols-[1fr_auto_1fr] items-center gap-4"
    >
      {hasPrevious ? (
        <Link
          href={reviewsPageHref(page - 1)}
          rel="prev"
          className={cn(linkClass, "justify-self-start")}
        >
          <ChevronLeftIcon aria-hidden className="size-5" />
          Previous
          <span className="sr-only"> page</span>
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-muted-foreground tabular-nums">
        Page {page} of {pageCount}
      </p>
      {hasNext ? (
        <Link
          href={reviewsPageHref(page + 1)}
          rel="next"
          className={cn(linkClass, "justify-self-end")}
        >
          Next
          <span className="sr-only"> page</span>
          <ChevronRightIcon aria-hidden className="size-5" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}

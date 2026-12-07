"use client"

import { catchError, type ErrorInfo } from "next/error"
import { CloudOffIcon } from "lucide-react"

import { routeActionClass } from "@/components/route-state"
import { Button } from "@/components/ui/button"
import { SubjectsPanel } from "@/app/subjects/subjects-panel"
import { HomeReviewsFrame } from "./home-reviews-frame"

// Catches a failed getReviewsPage(). An error boundary, not try/catch, for the
// same reasons as SubjectsErrorBoundary: a build that can't reach the backend
// still fails, and a failed revalidation keeps the cached page. The error
// itself is never shown. On the home page (homeSectionClassName set) the
// panel sits inside the section and under its heading, so the rest of the
// page stays up
function ReviewsError(
  { homeSectionClassName }: { homeSectionClassName?: string },
  { retry }: ErrorInfo,
) {
  const home = homeSectionClassName !== undefined
  const content = (
    <>
      <SubjectsPanel
        role="alert"
        icon={<CloudOffIcon aria-hidden className="size-5 shrink-0" />}
        heading="Reviews couldn't be loaded"
        headingLevel={home ? "h3" : "h2"}
      >
        <p>Please try again in a moment.</p>
      </SubjectsPanel>
      <div className="mt-4">
        <Button onClick={() => retry()} className={routeActionClass}>
          Try again
        </Button>
      </div>
    </>
  )

  return home ? (
    <HomeReviewsFrame className={homeSectionClassName}>{content}</HomeReviewsFrame>
  ) : (
    content
  )
}

export const ReviewsErrorBoundary = catchError(ReviewsError)

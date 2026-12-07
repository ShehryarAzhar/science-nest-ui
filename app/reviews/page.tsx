import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { routeActionClass } from "@/components/route-state";
import { buttonVariants } from "@/components/ui/button";
import { publicPageMetadata, REVIEWS_DESCRIPTION } from "@/lib/site-metadata";
import { cn } from "@/lib/utils";
import { ReviewList, ReviewListLoading } from "./review-list";
import { ReviewsErrorBoundary } from "./reviews-error-boundary";

export const metadata: Metadata = publicPageMetadata({
  title: "Reviews",
  description: REVIEWS_DESCRIPTION,
  path: "/reviews",
});

// No cookies. The header is static; the list is read per request (not
// cached) and streams in. "Write a review" is a plain link for everyone; the
// proxy sends guests to /login?next=/review/new
export default function ReviewsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-6 md:py-14">
      <header className="max-w-[65ch]">
        <h1 className="text-2xl md:text-3xl">Reviews</h1>
        <p className="mt-3 text-muted-foreground md:text-lg">
          What Science Nest students say about their lessons. Reviews are
          published once the tutor has read them.
        </p>
        <Link
          href="/review/new"
          className={cn(buttonVariants(), routeActionClass, "mt-6")}
        >
          Write a review
        </Link>
      </header>
      <div className="mt-8 md:mt-10">
        <ReviewsErrorBoundary>
          <Suspense fallback={<ReviewListLoading />}>
            <ReviewList />
          </Suspense>
        </ReviewsErrorBoundary>
      </div>
    </div>
  );
}

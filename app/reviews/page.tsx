import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { routeActionClass } from "@/components/route-state";
import { buttonVariants } from "@/components/ui/button";
import {
  getReviewsPage,
  parseReviewsPageParam,
  reviewsPageCount,
} from "@/lib/reviews";
import { publicPageMetadata, REVIEWS_DESCRIPTION } from "@/lib/site-metadata";
import { cn } from "@/lib/utils";
import { ReviewList, ReviewListLoading } from "./review-list";
import { reviewsPageHref, ReviewPagination } from "./review-pagination";
import { ReviewsErrorBoundary } from "./reviews-error-boundary";

// Each page is its own URL (?page=N, page 1 is plain /reviews) with its own
// title and canonical. Reading searchParams defers this to request time,
// alongside the list itself. An invalid value gets page 1's metadata; the
// page then shows not-found
export async function generateMetadata({
  searchParams,
}: PageProps<"/reviews">): Promise<Metadata> {
  const page = parseReviewsPageParam((await searchParams).page) ?? 1;
  return publicPageMetadata({
    title: page === 1 ? "Reviews" : `Reviews, page ${page}`,
    description: REVIEWS_DESCRIPTION,
    path: reviewsPageHref(page),
  });
}

// One page of reviews and the links to the others. A ?page= that isn't a
// whole number from 1 up, or is past the last page, is not-found (notFound()
// passes through ReviewsErrorBoundary untouched)
async function ReviewsPageList({
  searchParams,
}: {
  searchParams: PageProps<"/reviews">["searchParams"];
}) {
  const page = parseReviewsPageParam((await searchParams).page);
  if (page === null) notFound();

  const data = await getReviewsPage(page);
  if (data === null) notFound();

  return (
    <>
      <ReviewList reviews={data.results} />
      <ReviewPagination
        page={page}
        pageCount={reviewsPageCount(data.count)}
        hasPrevious={data.previous !== null}
        hasNext={data.next !== null}
      />
    </>
  );
}

// No cookies. The header is static; the list is read per request (not
// cached) and streams in. "Write a review" is a plain link for everyone; the
// proxy sends guests to /login?next=/review/new
export default function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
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
            <ReviewsPageList searchParams={searchParams} />
          </Suspense>
        </ReviewsErrorBoundary>
      </div>
    </div>
  );
}

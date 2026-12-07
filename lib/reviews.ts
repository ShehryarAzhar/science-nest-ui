import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { z } from "zod";

import { api, ApiError } from "@/lib/api-client";
import { parseUtcInstant } from "@/lib/time-zone";

// The one way to read the public review list, GET /reviews/?page=N
// (approved reviews only, newest first, REVIEWS_PAGE_SIZE a page, in DRF's
// page-number envelope). Not cached: it's read on every request, so a
// student's edit or delete and an approval in the Django admin show on the
// next visit. connection() marks it as request-time (axios isn't fetch, so
// Next can't tell on its own), which keeps it out of the prerendered HTML;
// callers render it inside <Suspense>. React cache() shares one backend call
// per page per request. A page past the last one (DRF's 404 "Invalid page.")
// resolves null. Any other failure throws; callers catch it with a
// catchError boundary. An empty first page is valid (nothing approved yet)

function isUtcInstant(value: string) {
  try {
    parseUtcInstant(value);
    return true;
  } catch {
    return false;
  }
}

const publicReviewSchema = z.object({
  id: z.number(),
  rating: z.number().int().min(1).max(5),
  comment: z.string(),
  reviewer_name: z.string(),
  created_at: z.string().refine(isUtcInstant),
});

export type PublicReview = z.infer<typeof publicReviewSchema>;

// The backend's page size, used only to show "Page n of N"; which pages
// exist comes from the envelope's next and previous
export const REVIEWS_PAGE_SIZE = 10;

const reviewsPageSchema = z.object({
  count: z.number().int().min(0),
  next: z.string().nullable(),
  previous: z.string().nullable(),
  results: z.array(publicReviewSchema),
});

export type ReviewsPage = z.infer<typeof reviewsPageSchema>;

export const getReviewsPage = cache(
  async (page: number): Promise<ReviewsPage | null> => {
    await connection();

    try {
      const body = await api.get<unknown>("/reviews/", {
        auth: "public",
        params: { page },
      });
      return reviewsPageSchema.parse(body);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404) return null;
      throw new Error(
        "Couldn't fetch reviews from API_BASE_URL. Is the backend running?",
        { cause },
      );
    }
  },
);

// Total pages for "Page n of N"; at least 1, so an empty list is page 1 of 1
export function reviewsPageCount(count: number) {
  return Math.max(1, Math.ceil(count / REVIEWS_PAGE_SIZE));
}

// The ?page= value: absent means page 1; anything but a whole number from 1
// up is null (the page shows not-found)
export function parseReviewsPageParam(
  value: string | string[] | undefined,
): number | null {
  if (value === undefined) return 1;
  if (typeof value !== "string" || !/^[1-9]\d{0,5}$/.test(value)) return null;
  return Number(value);
}

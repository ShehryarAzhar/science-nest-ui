import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { GENERIC_ERROR_MESSAGE } from "@/lib/drf-errors";
import { studentFetch, StudentApiError } from "@/lib/student-api";
import { parseUtcInstant } from "@/lib/time-zone";

// GET /reviews/me/ for Client Components (it fetches through studentFetch):
// the student's own review, approved or not. No review yet is a 404, which
// resolves null rather than an error. Specs 34–36 write to and refetch
// myReviewQueryKey after a submit, edit or delete

// The backend's reply to a second POST /reviews/ (spec 34 checks it with
// hasErrorMessage())
export const REVIEW_EXISTS_MESSAGE = "You have already written a review.";

function isUtcInstant(value: string) {
  try {
    parseUtcInstant(value);
    return true;
  } catch {
    return false;
  }
}

// Also checks the body of a POST (spec 34) or PATCH before it's written into
// the cache
export const myReviewSchema = z.object({
  id: z.number(),
  rating: z.number().int().min(1).max(5),
  comment: z.string(),
  approved: z.boolean(),
  created_at: z.string().refine(isUtcInstant),
  updated_at: z.string().refine(isUtcInstant),
});

export type MyReview = z.infer<typeof myReviewSchema>;

export const myReviewQueryKey = ["review", "me"] as const;

function invalidResponse() {
  // Never Zod's own text
  return new StudentApiError("GET", {
    kind: "invalid_response",
    status: null,
    fieldErrors: {},
    formErrors: [GENERIC_ERROR_MESSAGE],
  });
}

export function myReviewQueryOptions() {
  return queryOptions({
    queryKey: myReviewQueryKey,
    queryFn: async ({ signal }): Promise<MyReview | null> => {
      let body: unknown;
      try {
        body = await studentFetch<unknown>("/api/student/reviews/me", {
          signal,
        });
      } catch (error) {
        // No review yet: a normal state, so it's never retried or shown as
        // an error
        if (error instanceof StudentApiError && error.status === 404) {
          return null;
        }
        throw error;
      }
      const parsed = myReviewSchema.safeParse(body);
      if (!parsed.success) throw invalidResponse();
      return parsed.data;
    },
  });
}

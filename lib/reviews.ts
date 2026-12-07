import "server-only";

import { cacheLife } from "next/cache";
import { z } from "zod";

import { api } from "@/lib/api-client";
import { parseUtcInstant } from "@/lib/time-zone";

// The one way to read the public review list, GET /reviews/ (approved
// reviews only, newest first). Public and cached like getSubjects(), so
// pages using it prerender. On failure it throws, never returns an error
// value that would be cached; callers catch it with a catchError boundary.
// An empty list is valid (nothing approved yet) and never fails the build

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

export async function getReviews(): Promise<PublicReview[]> {
  "use cache";
  cacheLife("hours");

  try {
    const body = await api.get<unknown>("/reviews/", { auth: "public" });
    return z.array(publicReviewSchema).parse(body);
  } catch (cause) {
    throw new Error(
      "Couldn't fetch reviews from API_BASE_URL. Is the backend running?",
      { cause },
    );
  }
}

import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { z } from "zod";

import { api } from "@/lib/api-client";
import { parseUtcInstant } from "@/lib/time-zone";

// The one way to read the public review list, GET /reviews/ (approved
// reviews only, newest first). Not cached: it's read on every request, so a
// student's edit or delete and an approval in the Django admin show on the
// next visit. connection() marks it as request-time (axios isn't fetch, so
// Next can't tell on its own), which keeps it out of the prerendered HTML;
// callers render it inside <Suspense>. React cache() shares one backend call
// per request (HomeReviews and its ReviewList both read it). On failure it
// throws; callers catch it with a catchError boundary. An empty list is valid
// (nothing approved yet)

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

export const getReviews = cache(async (): Promise<PublicReview[]> => {
  await connection();

  try {
    const body = await api.get<unknown>("/reviews/", { auth: "public" });
    return z.array(publicReviewSchema).parse(body);
  } catch (cause) {
    throw new Error(
      "Couldn't fetch reviews from API_BASE_URL. Is the backend running?",
      { cause },
    );
  }
});

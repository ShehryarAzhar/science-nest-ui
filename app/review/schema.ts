import { z } from "zod";

import { required } from "@/app/classes/schema";

// The review form (spec 34). Field names match the backend's, so
// applyServerErrors() needs no rename. The comment is trimmed before it's
// counted and sent, as the backend trims it

export const COMMENT_MAX = 1000;

export type ReviewFormInput = {
  rating: number | null;
  comment: string;
};

export const reviewFormSchema = z.object({
  rating: required(z.number().int().min(1).max(5), "Choose a rating."),
  comment: z
    .string()
    .trim()
    .min(1, "Write a few words about your lessons.")
    .max(COMMENT_MAX, `Keep your review to ${COMMENT_MAX} characters or fewer.`),
});

export type ReviewValues = z.output<typeof reviewFormSchema>;

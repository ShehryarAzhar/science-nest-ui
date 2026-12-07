import type { Metadata } from "next";

import { ReviewShell } from "../review-shell";
import { EditReview } from "./edit-review";

export const metadata: Metadata = {
  title: "Edit your review",
  robots: { index: false },
};

// Static shell, like /review/new: the student's own review loads in the
// browser. No id in the URL, as the backend addresses it as "me"
export default function EditReviewPage() {
  return (
    <ReviewShell heading="Edit your review">
      <EditReview />
    </ReviewShell>
  );
}

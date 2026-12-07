import type { Metadata } from "next";

import { ReviewShell } from "../review-shell";
import { WriteReview } from "./write-review";

export const metadata: Metadata = {
  title: "Write a review",
  robots: { index: false },
};

// Static shell: the student's own review loads in the browser. The shell is
// a Client Component so a 403 can replace the whole page, heading included
export default function WriteReviewPage() {
  return (
    <ReviewShell heading="Write a review">
      <WriteReview />
    </ReviewShell>
  );
}

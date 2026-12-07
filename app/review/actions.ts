"use server";

import { refresh } from "next/cache";

// Called after a review is submitted, edited or deleted. refresh() clears
// the pages the browser keeps for back/forward navigation, so going Back to
// /reviews or the home page fetches the public list again instead of showing
// the copy from before the change. It reads and changes nothing on the
// server, so it needs no auth check
export async function refreshAfterReviewChange() {
  refresh();
}

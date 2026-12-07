"use client"

import { useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { refreshAfterReviewChange } from "@/app/review/actions"
import { StarRating } from "@/app/reviews/star-rating"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/sonner"
import { GENERIC_ERROR_MESSAGE } from "@/lib/drf-errors"
import { myReviewQueryKey, type MyReview } from "@/lib/my-review"
import { StudentApiError, studentFetch } from "@/lib/student-api"

// A 404 means the review is already gone (deleted in admin or another tab):
// the same outcome for the student, so it isn't an error
async function deleteReview(): Promise<"deleted" | "gone"> {
  try {
    await studentFetch<unknown>("/api/student/reviews/me", {
      method: "DELETE",
    })
    return "deleted"
  } catch (error) {
    if (error instanceof StudentApiError && error.status === 404) return "gone"
    throw error
  }
}

// The dialog's state for one opener: the dashboard card and /review/new's
// existing-review state (spec 36). `fallbackFocus` is where focus goes once
// the opener is gone (the review was deleted). A refetch that no longer
// holds the review being deleted closes the dialog
export function useDeleteReviewDialog(
  review: MyReview | null | undefined,
  fallbackFocus: () => HTMLElement | null,
) {
  const [target, setTarget] = useState<MyReview | null>(null)
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const present = target !== null && review?.id === target.id

  const openDialog = (forReview: MyReview, element: HTMLElement) => {
    opener.current = element
    setTarget(forReview)
    setOpen(true)
  }

  const dialog = (
    <DeleteReviewDialog
      target={target}
      open={open && present}
      onClose={() => setOpen(false)}
      onClosed={() => {
        setOpen(false)
        setTarget(null)
        opener.current = null
      }}
      finalFocus={() =>
        opener.current?.isConnected ? opener.current : fallbackFocus()
      }
    />
  )

  return { openDialog, dialog }
}

// The confirm dialog for the student's own review (spec 36), built like
// DeleteClassDialog. `target` stays set
// through the close animation so the content doesn't empty while it fades;
// the parent clears it in onClosed
export function DeleteReviewDialog({
  target,
  open,
  onClose,
  onClosed,
  finalFocus,
}: {
  target: MyReview | null
  open: boolean
  onClose: () => void
  onClosed: () => void
  finalFocus: () => HTMLElement | null
}) {
  const queryClient = useQueryClient()
  const keepRef = useRef<HTMLButtonElement>(null)
  // One request per confirm, however fast the clicks
  const deleting = useRef(false)
  const mutation = useMutation({ mutationFn: deleteReview })
  const pending = mutation.isPending

  async function confirm() {
    if (!target || deleting.current) return
    deleting.current = true

    let outcome: "deleted" | "gone"
    try {
      outcome = await mutation.mutateAsync()
    } catch {
      deleting.current = false
      return
    }

    // A focus refetch still in flight could write the old review back
    await queryClient.cancelQueries({ queryKey: myReviewQueryKey })
    // The card switches to its empty state as the dialog closes
    queryClient.setQueryData<MyReview | null>(myReviewQueryKey, null)
    onClose()
    if (outcome === "deleted") toast.success("Review deleted.")
    else toast("This review was already deleted.")
    // The public list is read per request; this also drops the browser's
    // back/forward copies of /reviews and the home page. Best effort
    void refreshAfterReviewChange().catch(() => {})
  }

  const error = mutation.error
  const errorMessage = error
    ? error instanceof StudentApiError
      ? error.message
      : GENERIC_ERROR_MESSAGE
    : null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose()
      }}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return
        deleting.current = false
        mutation.reset()
        onClosed()
      }}
      disablePointerDismissal={pending}
    >
      <DialogContent initialFocus={keepRef} finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle>Delete your review?</DialogTitle>
          <DialogDescription>
            This can&apos;t be undone. You can write a new review afterwards.
          </DialogDescription>
        </DialogHeader>

        {target && <ReviewSummary review={target} />}

        <div className="flex flex-col gap-4">
          {errorMessage && (
            <p role="alert" className="whitespace-pre-line text-destructive">
              {errorMessage}
            </p>
          )}
          <DialogFooter>
            <DialogClose
              ref={keepRef}
              disabled={pending}
              render={<Button variant="outline" size="lg" />}
            >
              Keep review
            </DialogClose>
            <Button
              variant="destructive"
              size="lg"
              disabled={pending}
              onClick={() => void confirm()}
            >
              {pending ? "Deleting…" : "Delete review"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// The review as its card shows it, with the card's eosin rule; a long
// comment is clamped, since it's only there to be recognised
function ReviewSummary({ review }: { review: MyReview }) {
  return (
    <div className="rounded-sm border border-border border-l-[3px] border-l-eosin px-3 py-2">
      <StarRating rating={review.rating} />
      <p className="mt-2 line-clamp-3 whitespace-pre-line wrap-anywhere">
        {review.comment}
      </p>
    </div>
  )
}

"use client"

import { useLayoutEffect, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ClockIcon } from "lucide-react"

import {
  ChoiceGroup,
  FormAlert,
  normalizeMutationError,
} from "@/app/classes/booking-form-parts"
import { ReviewStatusBadge } from "@/app/dashboard/own-review-card"
import { refreshAfterReviewChange } from "@/app/review/actions"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { toast } from "@/components/ui/sonner"
import { Textarea } from "@/components/ui/textarea"
import { hasErrorMessage } from "@/lib/drf-errors"
import { applyServerErrors } from "@/lib/form-errors"
import {
  myReviewQueryKey,
  myReviewSchema,
  REVIEW_EXISTS_MESSAGE,
  type MyReview,
} from "@/lib/my-review"
import { studentFetch } from "@/lib/student-api"
import {
  COMMENT_MAX,
  reviewFormSchema,
  type ReviewFormInput,
  type ReviewValues,
} from "./schema"
import { StarRatingInput } from "./star-rating-input"

// A star rating and a comment, posted through the student API proxy:
// writing (spec 34, POST) or editing the student's own review (spec 35,
// PATCH /reviews/me/)

// On-screen order: the first one with an error gets focus
const FIELDS = ["rating", "comment"] as const

const EMPTY: ReviewFormInput = { rating: null, comment: "" }

function valuesOf(review: MyReview | undefined): ReviewFormInput {
  return review ? { rating: review.rating, comment: review.comment } : EMPTY
}

export function ReviewForm({
  editing,
  onSubmitted,
}: {
  // The review being edited, as loaded. Read on mount only, so a background
  // refetch never resets what the student is typing
  editing?: MyReview
  // Called before the cache holds the new review, so /review/new keeps the
  // form (still "Submitting…") through the navigation rather than flashing
  // its existing-review state
  onSubmitted?: () => void
}) {
  const router = useRouter()
  const queryClient = useQueryClient()

  // What the form was filled from. The badge and the note read this, not
  // the live query: a save writes approved: false into the cache while the
  // form still reads "Saving…"
  const [baseline, setBaseline] = useState(editing)

  const form = useForm<ReviewFormInput, unknown, ReviewValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: valuesOf(editing),
  })
  const {
    control,
    register,
    formState: { errors },
  } = form
  const comment = useWatch({ control, name: "comment" })
  const length = comment.trim().length
  const over = length - COMMENT_MAX

  const mutation = useMutation({
    mutationFn: (body: ReviewValues) =>
      editing
        ? studentFetch<unknown>("/api/student/reviews/me", {
            method: "PATCH",
            body,
          })
        : studentFetch<unknown>("/api/student/reviews", {
            method: "POST",
            body,
          }),
  })
  // A ref, since two quick clicks land before a re-render. It stays true
  // through the navigation to the dashboard
  const submitting = useRef(false)
  const pending = mutation.isPending || mutation.isSuccess

  // With Cache Components, Next keeps a page left behind in React's
  // <Activity> and shows it again with its state. After a successful save
  // it's reset when the page is hidden, so a later visit never finds it
  // "Submitting…" or "Saving…", per node_modules/next/dist/docs/01-app/
  // 02-guides/preserving-ui-state.md. When editing it's reset to the saved
  // review. An unsaved draft is kept
  const saved = useRef<{ review: MyReview | undefined } | null>(null)
  const { reset: resetMutation } = mutation
  const { reset: resetForm } = form
  useLayoutEffect(
    () => () => {
      const result = saved.current
      if (!result) return
      saved.current = null
      submitting.current = false
      resetMutation()
      setBaseline(result.review)
      resetForm(valuesOf(result.review))
    },
    [resetMutation, resetForm],
  )

  async function save(values: ReviewValues) {
    if (submitting.current) return
    submitting.current = true
    form.clearErrors("root.server")

    let body: unknown
    try {
      body = await mutation.mutateAsync({
        rating: values.rating,
        comment: values.comment,
      })
    } catch (error) {
      submitting.current = false
      const normalized = normalizeMutationError(error)
      if (
        (!editing && hasErrorMessage(normalized, REVIEW_EXISTS_MESSAGE)) ||
        (editing && normalized.status === 404)
      ) {
        // Written, or deleted, elsewhere: fetched now, so the page shows
        // the existing-review or no-review state instead of the form
        void queryClient.invalidateQueries({ queryKey: myReviewQueryKey })
        return
      }
      applyServerErrors(form, normalized, { fields: FIELDS })
      return
    }

    onSubmitted?.()
    const parsed = myReviewSchema.safeParse(body)
    if (parsed.success) {
      queryClient.setQueryData(myReviewQueryKey, parsed.data)
    } else {
      void queryClient.invalidateQueries({
        queryKey: myReviewQueryKey,
        refetchType: "none",
      })
    }
    // Compared with what the form was filled from, not a later refetch
    const base = baseline ?? editing
    saved.current = {
      review: !base
        ? undefined
        : parsed.success
          ? parsed.data
          : {
              ...base,
              ...values,
              // The backend's rule: a change hides the review again
              approved:
                base.approved &&
                values.rating === base.rating &&
                values.comment === base.comment,
            },
    }
    // Drops the browser's back/forward copies of /reviews and the home page
    // (their list is read per request). Awaited so it doesn't race the
    // navigation; best effort, a failure never blocks the save
    await refreshAfterReviewChange().catch(() => {})
    toast.success(editing ? "Review updated." : "Review submitted.")
    router.push("/dashboard")
  }

  // handleSubmit is called per event, not during render: `save` reads the
  // submitting ref
  const onSubmit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(save)(event)

  const serverMessage = errors.root?.server?.message
  const commentDescribedBy = errors.comment
    ? "comment-count comment-error"
    : "comment-count"

  let submitLabel: string
  if (editing) submitLabel = pending ? "Saving…" : "Save changes"
  else submitLabel = pending ? "Submitting…" : "Submit review"

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex max-w-[65ch] flex-col gap-8"
    >
      {baseline && <ReviewStatusBadge approved={baseline.approved} />}

      <Controller
        control={control}
        name="rating"
        render={({ field, fieldState }) => (
          <ChoiceGroup
            id="rating"
            legend="Rating"
            error={fieldState.error?.message}
          >
            <StarRatingInput
              fieldRef={field.ref}
              value={field.value}
              onChange={field.onChange}
              invalid={fieldState.invalid}
              disabled={pending}
              labelledBy="rating-legend"
              describedBy={fieldState.error ? "rating-error" : undefined}
            />
          </ChoiceGroup>
        )}
      />

      <Field data-invalid={!!errors.comment} className="gap-3">
        <FieldLabel
          htmlFor="comment"
          className="font-heading text-xl font-semibold"
        >
          Your review
        </FieldLabel>
        <Textarea
          id="comment"
          rows={6}
          disabled={pending}
          aria-invalid={!!errors.comment}
          aria-describedby={commentDescribedBy}
          {...register("comment")}
        />
        <p
          id="comment-count"
          className="text-sm tabular-nums text-muted-foreground"
        >
          {length} / {COMMENT_MAX}
          {over > 0 &&
            ` · ${over} ${over === 1 ? "character" : "characters"} too many`}
        </p>
        <FieldError id="comment-error" className="whitespace-pre-line">
          {errors.comment?.message}
        </FieldError>
      </Field>

      <div className="flex flex-col gap-4 border-t border-border pt-6">
        <p className="flex gap-2 text-muted-foreground">
          <ClockIcon aria-hidden className="mt-1 size-4 shrink-0" />
          {baseline?.approved
            ? "Changes hide it until the tutor approves it again."
            : "Your review appears publicly once the tutor approves it."}
        </p>

        <FormAlert message={serverMessage} />

        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full text-base sm:w-auto sm:self-start sm:px-6"
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

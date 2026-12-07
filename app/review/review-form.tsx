"use client"

import { useLayoutEffect, useRef, type FormEvent } from "react"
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
} from "@/lib/my-review"
import { studentFetch } from "@/lib/student-api"
import {
  COMMENT_MAX,
  reviewFormSchema,
  type ReviewFormInput,
  type ReviewValues,
} from "./schema"
import { StarRatingInput } from "./star-rating-input"

// Spec 34: a star rating and a comment, posted through the student API
// proxy. Spec 35 reuses it for editing

// On-screen order: the first one with an error gets focus
const FIELDS = ["rating", "comment"] as const

const EMPTY: ReviewFormInput = { rating: null, comment: "" }

export function ReviewForm({
  onSubmitted,
}: {
  // Called before the cache holds the new review, so the page keeps the
  // form (still "Submitting…") through the navigation rather than flashing
  // its existing-review state
  onSubmitted: () => void
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const form = useForm<ReviewFormInput, unknown, ReviewValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: EMPTY,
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
      studentFetch<unknown>("/api/student/reviews", { method: "POST", body }),
  })
  // A ref, since two quick clicks land before a re-render. It stays true
  // through the navigation to the dashboard
  const submitting = useRef(false)
  const pending = mutation.isPending || mutation.isSuccess

  // With Cache Components, Next keeps a page left behind in React's
  // <Activity> and shows it again with its state. After a successful submit
  // it's reset when the page is hidden, so a later visit never finds it
  // "Submitting…", per node_modules/next/dist/docs/01-app/02-guides/
  // preserving-ui-state.md. An unsaved draft is kept
  const saved = useRef(false)
  const { reset: resetMutation } = mutation
  const { reset: resetForm } = form
  useLayoutEffect(
    () => () => {
      if (!saved.current) return
      saved.current = false
      submitting.current = false
      resetMutation()
      resetForm(EMPTY)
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
      if (hasErrorMessage(normalized, REVIEW_EXISTS_MESSAGE)) {
        // Written elsewhere: fetched now, so the page shows that review
        // instead of the form
        void queryClient.invalidateQueries({ queryKey: myReviewQueryKey })
        return
      }
      applyServerErrors(form, normalized, { fields: FIELDS })
      return
    }

    onSubmitted()
    const created = myReviewSchema.safeParse(body)
    if (created.success) {
      queryClient.setQueryData(myReviewQueryKey, created.data)
    } else {
      void queryClient.invalidateQueries({
        queryKey: myReviewQueryKey,
        refetchType: "none",
      })
    }
    saved.current = true
    toast.success("Review submitted.")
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

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex max-w-[65ch] flex-col gap-8"
    >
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
          Your review appears publicly once the tutor approves it.
        </p>

        <FormAlert message={serverMessage} />

        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full text-base sm:w-auto sm:self-start sm:px-6"
        >
          {pending ? "Submitting…" : "Submit review"}
        </Button>
      </div>
    </form>
  )
}

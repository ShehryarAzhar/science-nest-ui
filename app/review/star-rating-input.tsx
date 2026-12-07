"use client"

import type { RefCallBack } from "react-hook-form"
import { StarIcon } from "lucide-react"

import { RadioGroup, RadioStar } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

const STARS = [1, 2, 3, 4, 5] as const

// react-hook-form focuses a field through `ref.focus()`: the checked star,
// else the first. Not GROUP_TAB_STOP, whose comma selector matches in
// document order and would pick star 1 over a checked star 3
function starFocusRef(ref: RefCallBack) {
  return (element: HTMLElement | null) => {
    ref(
      element && {
        focus: () =>
          (
            element.querySelector<HTMLElement>(
              '[role="radio"][aria-checked="true"]',
            ) ?? element.querySelector<HTMLElement>('[role="radio"]')
          )?.focus(),
      },
    )
  }
}

// Five radios named "1 star" … "5 stars". Base UI's group moves and selects
// with the arrow keys, as a native radio group does. The stars up to the
// choice are filled; the names and the "n of 5" beside them carry the value,
// never the colour alone. No hover preview, so what's drawn is always what's
// announced
export function StarRatingInput({
  fieldRef,
  value,
  onChange,
  invalid,
  disabled,
  labelledBy,
  describedBy,
}: {
  fieldRef: RefCallBack
  value: number | null
  onChange: (value: number) => void
  invalid: boolean
  disabled: boolean
  labelledBy: string
  describedBy?: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <RadioGroup<number | null>
        ref={starFocusRef(fieldRef)}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        value={value}
        onValueChange={(rating) => rating !== null && onChange(rating)}
        disabled={disabled}
        className="-ml-2 flex w-auto gap-0"
      >
        {STARS.map((star) => (
          <RadioStar
            key={star}
            value={star}
            aria-label={star === 1 ? "1 star" : `${star} stars`}
          >
            <StarIcon
              aria-hidden
              className={cn(
                "size-7 transition-colors motion-reduce:transition-none",
                value !== null && star <= value
                  ? "fill-primary text-primary"
                  : "text-muted-foreground",
              )}
            />
          </RadioStar>
        ))}
      </RadioGroup>
      <p aria-hidden className="tabular-nums text-muted-foreground">
        {value === null ? "No rating yet" : `${value} of 5`}
      </p>
    </div>
  )
}

"use client"

import { CloudOffIcon } from "lucide-react"

import { SubjectsPanel } from "@/app/subjects/subjects-panel"
import { routeActionClass } from "@/components/route-state"
import { Button } from "@/components/ui/button"

// The review pages' shared states (specs 34 and 35), while the student's own
// review loads or when it couldn't be

// Static on purpose: CLAUDE.md › Design › Motion allows no pulse
export function ReviewLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading…</span>
      <div aria-hidden className="h-96 max-w-[65ch] rounded-lg bg-muted" />
    </div>
  )
}

export function ReviewLoadError({
  onRetry,
  retrying,
}: {
  onRetry: () => void
  retrying: boolean
}) {
  return (
    <div className="max-w-[65ch]">
      <SubjectsPanel
        role="alert"
        icon={<CloudOffIcon aria-hidden className="size-5 shrink-0" />}
        heading="Your review couldn't be loaded"
      >
        <p>Please try again in a moment.</p>
      </SubjectsPanel>
      <div className="mt-4">
        <Button
          onClick={onRetry}
          disabled={retrying}
          className={routeActionClass}
        >
          Try again
        </Button>
      </div>
    </div>
  )
}

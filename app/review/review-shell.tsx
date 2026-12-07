"use client"

import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"

import { BookingFrame } from "@/app/classes/booking-frame"
import { studentAccessFallback } from "@/components/student-access/student-access-fallback"
import { myReviewQueryOptions } from "@/lib/my-review"

// The review pages' frame (specs 34 and 35): the back link and the h1. A
// 403 from the own-review read (no Student profile) replaces the whole page,
// since the guard's state has its own layout and h1. Unlike BookingShell, it
// reads no availability
export function ReviewShell({
  heading,
  children,
}: {
  heading: string
  children: ReactNode
}) {
  const query = useQuery(myReviewQueryOptions())

  if (query.isError) {
    const fallback = studentAccessFallback(query.error)
    if (fallback) return fallback
  }

  return <BookingFrame heading={heading}>{children}</BookingFrame>
}

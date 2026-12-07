import { StarIcon } from "lucide-react"

import { cn } from "@/lib/utils"

// Read-only rating: filled primary stars for the rating, muted outlines for
// the rest. The icons are hidden; the text carries the rating, so it never
// relies on colour. No server-only marker: spec 34's dashboard card reuses it
export function StarRating({
  rating,
  className,
}: {
  rating: number
  className?: string
}) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <span className="sr-only">{rating} out of 5 stars</span>
      {[1, 2, 3, 4, 5].map((star) => (
        <StarIcon
          key={star}
          aria-hidden
          className={cn(
            "size-5 shrink-0",
            star <= rating
              ? "fill-primary text-primary"
              : "text-muted-foreground",
          )}
        />
      ))}
    </div>
  )
}

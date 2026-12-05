import { Link } from "@tanstack/react-router";
import { CalendarDays, Clock, MapPin, Send, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { NGO_CATEGORIES, type JomBantuCategory, type SlotWithNgo } from "@/integrations/jombantu/client";
import { formatSlotDate, formatSlotTimeRange, useSpotsLeft } from "@/lib/telegram-slots";
import { cn } from "@/lib/utils";

export function SpotsLeftText({ slot, className }: { slot: SlotWithNgo; className?: string }) {
  const { data: left, isLoading, isError } = useSpotsLeft(slot.id, slot.spots);
  if (isLoading) return <span className={cn("text-muted-foreground", className)}>Checking spots…</span>;
  if (isError || left === undefined) {
    return <span className={cn("text-muted-foreground", className)}>{slot.spots} spots</span>;
  }
  if (left === 0) return <span className={cn("font-medium text-destructive", className)}>Full</span>;
  return (
    <span className={cn("font-medium text-foreground", className)}>
      {left} of {slot.spots} spots left
    </span>
  );
}

export function SlotCard({ slot }: { slot: SlotWithNgo }) {
  return (
    <Link
      to="/slots/$id"
      params={{ id: slot.id }}
      className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
    >
      <div className="flex flex-wrap items-center gap-2">
        {slot.ngos?.category && <Badge variant="secondary">{slot.ngos.category}</Badge>}
        {slot.source === "telegram" && (
          <Badge variant="outline" className="gap-1 text-[11px]">
            <Send className="h-3 w-3 text-primary" />
            via Telegram
          </Badge>
        )}
      </div>
      <h3 className="mt-3 text-base font-semibold tracking-tight text-foreground group-hover:text-primary">
        {slot.title}
      </h3>
      {slot.ngos?.name && <p className="mt-0.5 text-sm text-muted-foreground">{slot.ngos.name}</p>}

      <dl className="mt-4 space-y-1.5 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
          <dt className="sr-only">Date</dt>
          <dd>{formatSlotDate(slot.date)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-primary" />
          <dt className="sr-only">Time</dt>
          <dd>{formatSlotTimeRange(slot.start_time, slot.end_time)}</dd>
        </div>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <dt className="sr-only">Place</dt>
          <dd className="line-clamp-2">{slot.place}</dd>
        </div>
      </dl>

      <div className="mt-auto flex items-center gap-2 border-t border-border pt-3 text-sm">
        <Users className="h-4 w-4 shrink-0 text-primary" />
        <SpotsLeftText slot={slot} />
      </div>
    </Link>
  );
}

export function CategoryChips({
  value,
  onChange,
}: {
  value: JomBantuCategory | "All";
  onChange: (value: JomBantuCategory | "All") => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
      {(["All", ...NGO_CATEGORIES] as const).map((cat) => {
        const active = value === cat;
        return (
          <button
            key={cat}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(cat)}
            className={cn(
              "min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
            )}
          >
            {cat}
          </button>
        );
      })}
    </div>
  );
}

export function SlotGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-56 animate-pulse rounded-xl border border-border bg-card" />
      ))}
    </div>
  );
}

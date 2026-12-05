import { createFileRoute } from "@tanstack/react-router";
import { CalendarX2, Send } from "lucide-react";
import { useState } from "react";

import { CategoryChips, SlotCard, SlotGridSkeleton } from "@/components/SlotCard";
import { Button } from "@/components/ui/button";
import type { JomBantuCategory } from "@/integrations/jombantu/client";
import { useUpcomingSlots } from "@/lib/telegram-slots";

export const Route = createFileRoute("/slots/")({
  head: () => ({
    meta: [
      { title: "Volunteer Slots — Jom Bantu" },
      {
        name: "description",
        content: "Upcoming volunteer slots posted by NGOs through the Jom Bantu Telegram bot. Book in a minute.",
      },
      { property: "og:title", content: "Volunteer Slots — Jom Bantu" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: SlotsPage,
});

function SlotsPage() {
  const [category, setCategory] = useState<JomBantuCategory | "All">("All");
  const { data: slots, isLoading, isError, refetch } = useUpcomingSlots(
    category === "All" ? undefined : category,
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-xs font-medium tracking-[0.2em] text-primary uppercase">Live from Telegram</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Volunteer slots
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
        NGOs post these slots by chatting with our Telegram bot. Pick one and book your spot.
      </p>

      <div className="mt-6">
        <CategoryChips value={category} onChange={setCategory} />
      </div>

      <div className="mt-6">
        {isLoading ? (
          <SlotGridSkeleton count={6} />
        ) : isError ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="text-sm text-foreground">We couldn't load volunteer slots right now.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : !slots?.length ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
            <CalendarX2 className="mx-auto h-8 w-8 text-primary" />
            <p className="mt-3 text-sm font-medium text-foreground">
              {category === "All"
                ? "No volunteer slots yet. Check back soon."
                : `No upcoming ${category.toLowerCase()} slots right now.`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Are you an NGO?{" "}
              <a
                href="https://t.me/JomBantu_bot"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <Send className="h-3 w-3" />
                Post a slot from Telegram
              </a>
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((slot) => (
              <SlotCard key={slot.id} slot={slot} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

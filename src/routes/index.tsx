import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, CalendarCheck, Clock, MapPin } from "lucide-react";
import { useMemo, useState } from "react";

import { SampleBadge } from "@/components/SampleBadge";
import { SlotCard, SlotGridSkeleton } from "@/components/SlotCard";
import { SubangNgoMap } from "@/components/SubangNgoMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NGO_CATEGORIES, SUBANG_NGOS, type NgoCategory, type SubangNgo } from "@/data/subang-ngos";
import { useUpcomingSlots } from "@/lib/telegram-slots";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Jom Bantu — Subang Jaya NGO Map & Volunteering" },
      {
        name: "description",
        content:
          "Explore 20 sample NGOs across Subang Jaya on an interactive map, book 1–2 hour volunteer slots, and donate exact items needed.",
      },
      { property: "og:title", content: "Jom Bantu — Subang Jaya NGO Map & Volunteering" },
      {
        property: "og:description",
        content:
          "Explore 20 sample NGOs across Subang Jaya on an interactive map and book volunteer shifts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapDiscoveryHome,
});

function MapDiscoveryHome() {
  const [selectedCategory, setSelectedCategory] = useState<NgoCategory | "All">("All");
  const [selectedSlug, setSelectedSlug] = useState<string>(SUBANG_NGOS[0]!.slug);

  const filteredNgos = useMemo(() => {
    if (selectedCategory === "All") return SUBANG_NGOS;
    return SUBANG_NGOS.filter((ngo) => ngo.category === selectedCategory);
  }, [selectedCategory]);

  const activeNgo: SubangNgo =
    filteredNgos.find((n) => n.slug === selectedSlug) ?? filteredNgos[0] ?? SUBANG_NGOS[0]!;

  return (
    <div>
      <section className="mx-auto max-w-7xl px-4 pt-8 pb-10 sm:px-6 sm:pt-12 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.2em] text-primary uppercase">
              Subang Jaya · 20 sample NGOs (demo)
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Volunteer nearby. Give exactly what is needed.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Pick a Subang Jaya NGO on the map, book a short 1–2 hour slot, and track your
              verified shifts and live item pledges in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="shadow-accent">
              <Link to="/ngos">
                Browse all 20 NGOs
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/calendar">
                <CalendarCheck className="h-4 w-4 text-primary" />
                My Calendar
              </Link>
            </Button>
          </div>
        </motion.div>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          {(["All", ...NGO_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  const firstMatch =
                    cat === "All"
                      ? SUBANG_NGOS[0]
                      : SUBANG_NGOS.find((item) => item.category === cat);
                  if (firstMatch) setSelectedSlug(firstMatch.slug);
                }}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-8">
            <SubangNgoMap
              ngos={filteredNgos}
              selectedSlug={activeNgo.slug}
              onSelect={(ngo) => setSelectedSlug(ngo.slug)}
            />
          </div>

          <div className="flex flex-col gap-4 lg:col-span-4">
            <article className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-secondary">
                <img
                  src={activeNgo.image}
                  alt={activeNgo.name}
                  className="h-full w-full object-cover"
                />
                <Badge className="absolute top-3 left-3 border border-border/60 bg-background/90 text-foreground backdrop-blur">
                  {activeNgo.category}
                </Badge>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {activeNgo.name}
                  </h2>
                  <SampleBadge className="mt-1" />
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {activeNgo.neighborhood} · {activeNgo.distanceKm} km away
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {activeNgo.summary}
                </p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  Next shift: {activeNgo.defaultTask}
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/ngos/$slug" params={{ slug: activeNgo.slug }}>
                      Check out more
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/ngos/$slug/book" params={{ slug: activeNgo.slug }}>
                      Volunteer Check-In
                    </Link>
                  </Button>
                </div>
              </div>
            </article>

            <div className="rounded-xl border border-border bg-card p-3">
              <p className="px-2 pb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Showing {filteredNgos.length} in Subang Jaya
              </p>
              <div className="max-h-[168px] space-y-1 overflow-y-auto pr-1">
                {filteredNgos.map((ngo) => {
                  const isSelected = ngo.slug === activeNgo.slug;
                  return (
                    <button
                      key={ngo.slug}
                      type="button"
                      onClick={() => setSelectedSlug(ngo.slug)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? "bg-primary/15 text-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      <span className="truncate font-medium">{ngo.name}</span>
                      <span className="ml-2 shrink-0 text-[11px] text-muted-foreground">
                        {ngo.distanceKm} km
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      <LiveSlotsSection />
    </div>
  );
}

function LiveSlotsSection() {
  const { data: slots, isLoading, isError } = useUpcomingSlots(undefined, 6);

  return (
    <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8" aria-labelledby="live-slots-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] text-primary uppercase">Posted via Telegram</p>
          <h2 id="live-slots-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Live volunteer slots
          </h2>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/slots">
            See all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="mt-5">
        {isLoading ? (
          <SlotGridSkeleton count={3} />
        ) : isError ? (
          <p className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            We couldn't load volunteer slots right now. Please try again soon.
          </p>
        ) : !slots?.length ? (
          <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
            No volunteer slots yet. Check back soon.
          </p>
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

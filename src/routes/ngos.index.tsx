import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Clock, MapPin, Search } from "lucide-react";

import { SampleBadge } from "@/components/SampleBadge";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NGO_CATEGORIES, SUBANG_NGOS, type NgoCategory } from "@/data/subang-ngos";

export const Route = createFileRoute("/ngos/")({
  head: () => ({
    meta: [
      { title: "20 Subang Jaya NGOs — Jom Bantu Directory" },
      {
        name: "description",
        content:
          "Browse 20 sample (demo) NGOs in Subang Jaya across animal shelters, children's homes, elderly care, food banks, and flood relief.",
      },
      { property: "og:title", content: "20 Subang Jaya NGOs — Jom Bantu Directory" },
      {
        property: "og:description",
        content:
          "Discover sample (demo) Subang Jaya NGOs with live needs lists and short 1–2 hour volunteer check-in slots.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NgosDirectoryPage,
});

function NgosDirectoryPage() {
  const [selectedCategory, setSelectedCategory] = useState<NgoCategory | "All">("All");
  const [query, setQuery] = useState("");

  const ngos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SUBANG_NGOS.filter((ngo) => {
      const matchesCategory = selectedCategory === "All" || ngo.category === selectedCategory;
      const matchesSearch =
        !q ||
        ngo.name.toLowerCase().includes(q) ||
        ngo.neighborhood.toLowerCase().includes(q) ||
        ngo.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, query]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Subang Jaya NGO Directory
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            20 sample (demo) organizations across SS12–SS19, USJ 1–21, Bandar Sunway, and Putra Heights.
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search NGO, SS15, USJ..."
            className="pl-9"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(["All", ...NGO_CATEGORIES] as const).map((cat) => {
          const active = selectedCategory === cat;
          const count =
            cat === "All"
              ? SUBANG_NGOS.length
              : SUBANG_NGOS.filter((item) => item.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {ngos.map((ngo, index) => (
          <motion.article
            key={ngo.slug}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.3,
              delay: Math.min(index * 0.03, 0.24),
              ease: [0.22, 1, 0.36, 1],
            }}
            className="hairline-card flex flex-col overflow-hidden rounded-xl"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-secondary">
              <img
                src={ngo.image}
                alt={ngo.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
              <Badge className="absolute top-3 left-3 border border-border/70 bg-background/90 text-foreground backdrop-blur">
                {ngo.category}
              </Badge>
              <span className="absolute right-3 bottom-3 rounded-md bg-background/85 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur">
                {ngo.distanceKm} km
              </span>
            </div>

            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  {ngo.name}
                </h2>
                <SampleBadge className="mt-0.5" />
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                {ngo.neighborhood}
              </p>
              <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {ngo.summary}
              </p>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" />
                {ngo.defaultTask}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-border/70 pt-4">
                <Button asChild variant="outline" size="sm">
                  <Link to="/ngos/$slug" params={{ slug: ngo.slug }}>
                    Check out more
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/ngos/$slug/book" params={{ slug: ngo.slug }}>
                    Volunteer Check-In
                  </Link>
                </Button>
              </div>
            </div>
          </motion.article>
        ))}
      </div>

      {ngos.length === 0 && (
        <div className="mt-12 rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">No Subang Jaya NGOs match your filter.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              setSelectedCategory("All");
              setQuery("");
            }}
          >
            Reset filters
          </Button>
        </div>
      )}
    </section>
  );
}
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Send,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { SpotsLeftText } from "@/components/SlotCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SlotWithNgo } from "@/integrations/jombantu/client";
import {
  bookSlot,
  formatSlotDate,
  formatSlotTimeRange,
  googleCalendarUrl,
  slotKeys,
  useSlot,
  useSpotsLeft,
} from "@/lib/telegram-slots";

export const Route = createFileRoute("/slots/$id")({
  head: () => ({
    meta: [
      { title: "Volunteer Slot — Jom Bantu" },
      { name: "description", content: "See the details of this volunteer slot and book your spot." },
      { property: "og:title", content: "Volunteer Slot — Jom Bantu" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: SlotDetailPage,
});

function BackLink() {
  return (
    <Link
      to="/slots"
      className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      All volunteer slots
    </Link>
  );
}

function SlotDetailPage() {
  const { id } = Route.useParams();
  const { data: slot, isLoading, isError, refetch } = useSlot(id);

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <BackLink />
      {isLoading ? (
        <div className="mt-6 space-y-4" aria-busy="true">
          <div className="h-8 w-2/3 animate-pulse rounded-md bg-card" />
          <div className="h-48 animate-pulse rounded-xl border border-border bg-card" />
        </div>
      ) : isError ? (
        <div className="mt-6 rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-foreground">We couldn't load this slot right now.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : !slot ? (
        <div className="mt-6 rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-primary" />
          <h1 className="mt-3 text-lg font-semibold text-foreground">Slot not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This slot may have been removed, or the link is wrong.
          </p>
          <Button asChild className="mt-5">
            <Link to="/slots">See upcoming slots</Link>
          </Button>
        </div>
      ) : (
        <SlotDetail slot={slot} />
      )}
    </section>
  );
}

function SlotDetail({ slot }: { slot: SlotWithNgo }) {
  const [booked, setBooked] = useState(false);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        {slot.ngos?.category && <Badge variant="secondary">{slot.ngos.category}</Badge>}
        {slot.source === "telegram" && (
          <Badge variant="outline" className="gap-1 text-[11px]">
            <Send className="h-3 w-3 text-primary" />
            via Telegram
          </Badge>
        )}
      </div>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {slot.title}
      </h1>
      {slot.ngos?.name && (
        <p className="mt-1 text-sm text-muted-foreground">
          by <span className="font-medium text-foreground">{slot.ngos.name}</span>
        </p>
      )}

      {booked ? (
        <BookingSuccess slot={slot} />
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SlotFacts slot={slot} className="lg:col-span-7" />
          <BookingForm slot={slot} onBooked={() => setBooked(true)} className="lg:col-span-5" />
        </div>
      )}
    </div>
  );
}

function SlotFacts({ slot, className }: { slot: SlotWithNgo; className?: string }) {
  return (
    <div className={`rounded-xl border border-border bg-card p-5 sm:p-6 ${className ?? ""}`}>
      <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">What you'll do</h2>
      <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-foreground">{slot.task}</p>

      <dl className="mt-5 space-y-3 text-sm">
        <Fact icon={CalendarDays} label="Date" value={formatSlotDate(slot.date)} />
        <Fact icon={Clock} label="Time" value={formatSlotTimeRange(slot.start_time, slot.end_time)} />
        <Fact icon={MapPin} label="Place" value={slot.place} />
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <dt className="text-xs text-muted-foreground">Spots</dt>
            <dd>
              <SpotsLeftText slot={slot} />
            </dd>
          </div>
        </div>
      </dl>

      <div className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-5 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Age limit</p>
          <p className="mt-0.5 text-foreground">{slot.age_limit || "No age limit"}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Bring / good to know</p>
          <p className="mt-0.5 whitespace-pre-line text-foreground">{slot.requirements || "Nothing special"}</p>
        </div>
      </div>

      {slot.ngos?.address && (
        <p className="mt-5 border-t border-border pt-4 text-xs text-muted-foreground">
          NGO address: {slot.ngos.address}
        </p>
      )}
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-foreground">{value}</dd>
      </div>
    </div>
  );
}

function BookingForm({
  slot,
  onBooked,
  className,
}: {
  slot: SlotWithNgo;
  onBooked: () => void;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const { data: left, isLoading: checking } = useSpotsLeft(slot.id, slot.spots);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isFull = left === 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await bookSlot({ listing_id: slot.id, name, email, phone: phone || null });
    setSubmitting(false);
    void queryClient.invalidateQueries({ queryKey: slotKeys.spotsLeft(slot.id) });
    if (result.ok) onBooked();
    else setError(result.error);
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6 ${className ?? ""}`}
      noValidate
    >
      <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Book your spot</h2>

      <div className="space-y-1.5">
        <Label htmlFor="booking-name">Name</Label>
        <Input
          id="booking-name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isFull || submitting}
          required
          className="h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="booking-email">Email</Label>
        <Input
          id="booking-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isFull || submitting}
          required
          className="h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="booking-phone">
          Phone <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="booking-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={isFull || submitting}
          className="h-11"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full shadow-accent" disabled={isFull || submitting || checking}>
        {isFull ? "Full" : submitting ? "Booking…" : "Book my spot"}
      </Button>
      <p className="text-xs text-muted-foreground">
        Your name and contact are shared only with {slot.ngos?.name ?? "the NGO"} for this slot.
      </p>
    </form>
  );
}

function BookingSuccess({ slot }: { slot: SlotWithNgo }) {
  return (
    <div className="mt-6 rounded-xl border border-primary/40 bg-card p-6 text-center shadow-accent sm:p-8">
      <CheckCircle2 className="mx-auto h-10 w-10 text-status-confirmed" />
      <h2 className="mt-4 text-2xl font-semibold text-foreground">You're booked!</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        <strong className="text-foreground">{slot.title}</strong>
        {slot.ngos?.name ? ` with ${slot.ngos.name}` : ""}
      </p>
      <ul className="mx-auto mt-4 max-w-sm space-y-1.5 text-left text-sm text-foreground">
        <li className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
          {formatSlotDate(slot.date)}
        </li>
        <li className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-primary" />
          {formatSlotTimeRange(slot.start_time, slot.end_time)}
        </li>
        <li className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          {slot.place}
        </li>
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">The NGO has been notified in Telegram.</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild size="lg">
          <a href={googleCalendarUrl(slot)} target="_blank" rel="noreferrer">
            <CalendarPlus className="h-4 w-4" />
            Add to Google Calendar
          </a>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/slots">See more slots</Link>
        </Button>
      </div>
    </div>
  );
}

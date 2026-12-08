import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock, Download, MapPin } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { getNgoBySlug } from "@/data/subang-ngos";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { buildShiftIcs, parseSlotDurationHours } from "@/lib/hulur-domain";

export const Route = createFileRoute("/ngos/$slug_/book")({
  loader: ({ params }) => {
    const ngo = getNgoBySlug(params.slug);
    if (!ngo) throw notFound();
    return { ngoName: ngo.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `Volunteer Check-In — ${loaderData.ngoName} | Jom Bantu`
          : "Volunteer Shift Booking — Jom Bantu",
      },
      {
        name: "description",
        content: "Pick a calendar date and 1–2 hour volunteer time slot in Subang Jaya.",
      },
      { property: "og:title", content: "Pick Your Volunteer Day & Time Slot — Jom Bantu" },
      { property: "og:description", content: "Book a short volunteer shift (sample NGO listing)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VolunteerBookSlotPage,
});

function VolunteerBookSlotPage() {
  const { slug } = Route.useParams();
  const ngo = getNgoBySlug(slug)!;
  const { identity } = useAuth();
  const queryClient = useQueryClient();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(tomorrow);
  const [selectedSlot, setSelectedSlot] = useState<string>(ngo.availableSlots[0] ?? "09:00 – 11:00");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookedShift, setBookedShift] = useState<{ dateStr: string; slot: string } | null>(null);

  const handleConfirmBooking = async () => {
    if (!identity.user) {
      toast.error("Please sign in to confirm your volunteer slot.");
      return;
    }
    if (!selectedDate) {
      toast.error("Pick a date on the calendar first.");
      return;
    }
    setSubmitting(true);
    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const durationHours = parseSlotDurationHours(selectedSlot);
      const { error } = await supabase.from("volunteer_bookings").insert({
        user_id: identity.user.id,
        volunteer_name:
          identity.profile?.display_name || identity.user.email?.split("@")[0] || "Volunteer",
        volunteer_email: identity.user.email ?? "",
        ngo_slug: ngo.slug,
        ngo_name: ngo.name,
        ngo_category: ngo.category,
        shift_date: dateStr,
        time_slot: selectedSlot,
        duration_hours: durationHours,
        task_title: ngo.defaultTask,
        status: "confirmed",
        notes: notes.trim(),
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["volunteer-bookings"] });
      setBookedShift({ dateStr, slot: selectedSlot });
      toast.success("Volunteer slot booked and added to your calendar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not book slot.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadIcs = () => {
    if (!bookedShift) return;
    const ics = buildShiftIcs({
      title: ngo.defaultTask,
      ngoName: ngo.name,
      location: ngo.address,
      shiftDate: bookedShift.dateStr,
      timeSlot: bookedShift.slot,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jombantu-${ngo.slug}-${bookedShift.dateStr}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/ngos/$slug"
        params={{ slug: ngo.slug }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to {ngo.name}
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mt-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{ngo.category}</Badge>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            {ngo.neighborhood}
          </span>
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
          Volunteer Check-In · {ngo.name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose your day on the calendar and pick a short time slot for {ngo.defaultTask}.
        </p>

        {bookedShift ? (
          <div className="mt-8 rounded-xl border border-primary/40 bg-card p-8 text-center shadow-accent">
            <CheckCircle2 className="mx-auto h-10 w-10 text-status-confirmed" />
            <h2 className="mt-4 text-2xl font-semibold text-foreground">Shift Confirmed</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              You are booked at <strong className="text-foreground">{ngo.name}</strong> on{" "}
              <strong className="text-foreground">{bookedShift.dateStr}</strong> ({bookedShift.slot}
              ).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={handleDownloadIcs}>
                <Download className="h-4 w-4" />
                Add to Calendar (.ics)
              </Button>
              <Button asChild>
                <Link to="/calendar">
                  <CalendarCheck className="h-4 w-4" />
                  View My Calendar
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-xl border border-border bg-card p-6 lg:col-span-6">
              <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
                1. Pick a Day
              </h2>
              <div className="mt-4 flex justify-center">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={(date) => date < today}
                  className="rounded-lg border border-border bg-background p-3"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-6 lg:col-span-6">
              <div>
                <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
                  2. Select Time Slot
                </h2>
                <p className="mt-2 text-sm text-foreground">
                  {selectedDate ? format(selectedDate, "EEEE, d MMMM yyyy") : "Choose a date"}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ngo.availableSlots.map((slot) => {
                    const active = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                          active
                            ? "border-primary bg-primary/15 text-foreground"
                            : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                        }`}
                      >
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <Clock className="h-4 w-4 text-primary" />
                          {slot}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {parseSlotDurationHours(slot)}h
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5">
                  <label htmlFor="shift-notes" className="text-xs font-medium text-muted-foreground">
                    Optional note for {ngo.coordinator}
                  </label>
                  <Textarea
                    id="shift-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Coming with 2 Sunway campus friends"
                    className="mt-1.5 min-h-[76px]"
                  />
                </div>
              </div>

              <div className="mt-6 border-t border-border pt-5">
                {identity.user ? (
                  <Button
                    size="lg"
                    className="w-full shadow-accent"
                    disabled={submitting || !selectedDate}
                    onClick={() => void handleConfirmBooking()}
                  >
                    {submitting ? "Confirming slot…" : `Confirm Shift (${selectedSlot})`}
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Log in as a volunteer to lock in your calendar slot and earn verified hours.
                    </p>
                    <Button asChild size="lg" className="w-full shadow-accent">
                      <Link to="/auth" search={{ next: `/ngos/${ngo.slug}/book` }}>
                        Log In to Confirm Slot
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  );
}
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { motion } from "framer-motion";
import {
  Award,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  QrCode,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { QrCodeSvg } from "@/components/QrCodeSvg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { getNgoBySlug } from "@/data/subang-ngos";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { buildShiftIcs, getVolunteerBadgeProgress } from "@/lib/hulur-domain";

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "My Volunteer Calendar — Jom Bantu" },
      {
        name: "description",
        content:
          "Track every Subang Jaya volunteer shift you signed up for, clock in with rotating QR, and download verified certificates.",
      },
      { property: "og:title", content: "My Volunteer Calendar — Jom Bantu" },
      {
        property: "og:description",
        content: "View your booked volunteer shifts, verified hours, and digital certificates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VolunteerCalendarPage,
});

function VolunteerCalendarPage() {
  const { identity, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [qrBooking, setQrBooking] = useState<Tables<"volunteer_bookings"> | null>(null);
  const [certBooking, setCertBooking] = useState<Tables<"volunteer_bookings"> | null>(null);
  const [minuteBucket, setMinuteBucket] = useState(() => Math.floor(Date.now() / 60_000));

  useEffect(() => {
    if (!qrBooking) return;
    const id = window.setInterval(() => setMinuteBucket(Math.floor(Date.now() / 60_000)), 15_000);
    return () => window.clearInterval(id);
  }, [qrBooking]);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["volunteer-bookings", identity.user?.id],
    enabled: Boolean(identity.user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("volunteer_bookings")
        .select("*")
        .eq("user_id", identity.user!.id)
        .order("shift_date", { ascending: true })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  const activeBookedDates = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== "cancelled")
        .map((b) => parseISO(b.shift_date)),
    [bookings],
  );

  const filteredBookings = useMemo(() => {
    if (!selectedDate) return bookings;
    const key = format(selectedDate, "yyyy-MM-dd");
    return bookings.filter((b) => b.shift_date === key);
  }, [bookings, selectedDate]);

  const verifiedHours = useMemo(() => {
    const completedHours = bookings
      .filter((b) => b.status === "completed")
      .reduce((sum, b) => sum + Number(b.duration_hours || 0), 0);
    return Math.max(completedHours, Number(identity.profile?.verified_hours ?? 0));
  }, [bookings, identity.profile?.verified_hours]);

  const badge = getVolunteerBadgeProgress(verifiedHours);

  const handleCancelShift = async (booking: Tables<"volunteer_bookings">) => {
    const { error } = await supabase
      .from("volunteer_bookings")
      .update({ status: "cancelled" })
      .eq("id", booking.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["volunteer-bookings"] });
    toast.success("Slot released and offered to the next volunteer on the waitlist.");
  };

  const handleClockAction = async (booking: Tables<"volunteer_bookings">) => {
    const now = new Date().toISOString();
    const isClockIn = booking.status === "confirmed";
    const payload = isClockIn
      ? { status: "checked_in", checked_in_at: now }
      : { status: "completed", checked_out_at: now };

    const { error } = await supabase
      .from("volunteer_bookings")
      .update(payload)
      .eq("id", booking.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["volunteer-bookings"] });
    setQrBooking(null);
    toast.success(
      isClockIn
        ? "Clocked in! Scan again when your shift finishes."
        : "Clocked out! Hours logged for coordinator confirmation.",
    );
  };

  const handleDownloadIcs = (booking: Tables<"volunteer_bookings">) => {
    const ngo = getNgoBySlug(booking.ngo_slug);
    const ics = buildShiftIcs({
      title: booking.task_title,
      ngoName: booking.ngo_name,
      location: ngo?.address ?? "Subang Jaya, Selangor",
      shiftDate: booking.shift_date,
      timeSlot: booking.time_slot,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jombantu-${booking.ngo_slug}-${booking.shift_date}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authLoading && !identity.user) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <CalendarIcon className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
          Your Volunteer Calendar
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in to see every Subang Jaya shift you signed up for, clock in with rotating QR, and
          access verified certificates.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild size="lg" className="shadow-accent">
            <Link to="/auth" search={{ next: "/calendar" }}>
              Volunteer Login
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/ngos">Browse 20 NGOs</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
      >
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            My Volunteer Calendar
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            All shifts you signed up for across Subang Jaya, with rotating QR clock-in and verified
            certificates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-5 py-3.5">
          <Award className="h-5 w-5 text-primary" />
          <div className="min-w-[180px]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">
                {badge.tier} Tier · {verifiedHours}h
              </span>
              {badge.nextTier && (
                <span className="text-muted-foreground">
                  {badge.hoursRemaining}h to {badge.nextTier}
                </span>
              )}
            </div>
            <Progress value={badge.progressPercent} className="mt-1.5 h-1.5" />
          </div>
        </div>
      </motion.div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-xl border border-border bg-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              Signed-Up Dates
            </h2>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(undefined)}
                className="text-xs font-medium text-primary hover:underline"
              >
                Show all dates
              </button>
            )}
          </div>
          <div className="mt-4 flex justify-center">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              modifiers={{ booked: activeBookedDates }}
              modifiersClassNames={{
                booked: "bg-primary/25 text-foreground font-semibold ring-1 ring-primary",
              }}
              className="rounded-lg border border-border bg-background p-3"
            />
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Highlighted dates show your confirmed Subang Jaya volunteer shifts.
          </p>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              {selectedDate
                ? `Shifts on ${format(selectedDate, "d MMM yyyy")}`
                : `All Signed-Up Shifts (${bookings.length})`}
            </h2>
            <Button asChild variant="outline" size="sm">
              <Link to="/ngos">Book another shift</Link>
            </Button>
          </div>

          {isLoading ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Loading your shifts…
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center">
              <p className="text-sm text-muted-foreground">
                {selectedDate
                  ? "No volunteer shifts signed up on this date."
                  : "You haven't signed up for a volunteer shift yet."}
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link to="/ngos">Explore 20 Subang Jaya NGOs</Link>
              </Button>
            </div>
          ) : (
            filteredBookings.map((booking) => (
              <article
                key={booking.id}
                className="hairline-card rounded-xl p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{booking.ngo_category}</Badge>
                      <Badge
                        variant={booking.status === "cancelled" ? "destructive" : "outline"}
                        className={
                          booking.status === "completed"
                            ? "border-status-confirmed text-status-confirmed"
                            : booking.status === "checked_in"
                              ? "border-primary text-primary"
                              : ""
                        }
                      >
                        {booking.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <h3 className="mt-2 text-lg font-semibold text-foreground">
                      {booking.ngo_name}
                    </h3>
                    <p className="text-sm text-muted-foreground">{booking.task_title}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold text-foreground">
                      {format(parseISO(booking.shift_date), "EEE, d MMM yyyy")}
                    </p>
                    <p className="mt-0.5 flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      {booking.time_slot} ({booking.duration_hours}h)
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
                  {(booking.status === "confirmed" || booking.status === "checked_in") && (
                    <Button size="sm" onClick={() => setQrBooking(booking)}>
                      <QrCode className="h-4 w-4" />
                      {booking.status === "confirmed" ? "QR Clock-In" : "QR Clock-Out"}
                    </Button>
                  )}
                  {booking.status === "completed" && (
                    <Button size="sm" variant="outline" onClick={() => setCertBooking(booking)}>
                      <Award className="h-4 w-4 text-primary" />
                      View Certificate
                    </Button>
                  )}
                  {booking.status !== "cancelled" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDownloadIcs(booking)}
                    >
                      <Download className="h-4 w-4" />
                      .ics
                    </Button>
                  )}
                  {booking.status === "confirmed" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto text-destructive hover:text-destructive"
                      onClick={() => void handleCancelShift(booking)}
                    >
                      <XCircle className="h-4 w-4" />
                      Can&apos;t make it
                    </Button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      <Dialog open={qrBooking !== null} onOpenChange={(open) => !open && setQrBooking(null)}>
        <DialogContent>
          {qrBooking && (
            <div className="flex flex-col items-center text-center">
              <DialogHeader>
                <DialogTitle>
                  {qrBooking.status === "confirmed" ? "Rotating QR Clock-In" : "QR Clock-Out"}
                </DialogTitle>
                <DialogDescription>
                  {qrBooking.ngo_name} · Code rotates every 60 seconds to prevent sharing.
                </DialogDescription>
              </DialogHeader>
              <div className="my-5">
                <QrCodeSvg value={`${qrBooking.qr_token}-${minuteBucket}`} size={180} />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                Token {qrBooking.qr_token.slice(0, 8).toUpperCase()} · Window #{minuteBucket % 1000}
              </p>
              <Button className="mt-5 w-full" onClick={() => void handleClockAction(qrBooking)}>
                <CheckCircle2 className="h-4 w-4" />
                {qrBooking.status === "confirmed"
                  ? "Confirm Arrival at Venue"
                  : "Complete Shift & Log Hours"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={certBooking !== null} onOpenChange={(open) => !open && setCertBooking(null)}>
        <DialogContent>
          {certBooking && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>Verified Certificate of Service</DialogTitle>
                <DialogDescription>Issued via Jom Bantu · Subang Jaya</DialogDescription>
              </DialogHeader>
              <div className="rounded-xl border border-primary/40 bg-secondary/40 p-6">
                <p className="text-[11px] font-medium tracking-[0.2em] text-primary uppercase">
                  Certificate of Verified Volunteering
                </p>
                <p className="mt-3 text-2xl font-semibold text-foreground">
                  {certBooking.volunteer_name}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {certBooking.task_title} · {certBooking.ngo_name}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>
                    {certBooking.shift_date} · {certBooking.duration_hours} hours
                  </span>
                  <span className="font-mono text-primary">
                    ID HUL-{certBooking.id.slice(0, 6).toUpperCase()}
                  </span>
                </div>
              </div>
              <Button asChild className="w-full">
                <a
                  href={`https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
                    `${certBooking.task_title} — ${certBooking.ngo_name}`,
                  )}&organizationName=${encodeURIComponent(certBooking.ngo_name)}&certId=${encodeURIComponent(
                    `HUL-${certBooking.id.slice(0, 6).toUpperCase()}`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="h-4 w-4" />
                  Add to LinkedIn
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
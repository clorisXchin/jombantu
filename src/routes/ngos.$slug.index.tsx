import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarPlus,
  Clock,
  MapPin,
  PackageCheck,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { QrCodeSvg } from "@/components/QrCodeSvg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { getNgoBySlug } from "@/data/subang-ngos";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { getFulfillmentRate, getWishlistRemaining } from "@/lib/hulur-domain";
import { getPublicWishlistByNgo } from "@/lib/hulur.functions";

const wishlistQueryOptions = (ngoSlug: string) =>
  queryOptions({
    queryKey: ["ngo-wishlist", ngoSlug],
    queryFn: () => getPublicWishlistByNgo({ data: { ngoSlug } }),
  });

export const Route = createFileRoute("/ngos/$slug/")({
  loader: async ({ params, context }) => {
    const ngo = getNgoBySlug(params.slug);
    if (!ngo) throw notFound();
    await context.queryClient.ensureQueryData(wishlistQueryOptions(params.slug));
    return { ngoSlug: ngo.slug, ngoName: ngo.name, ngoCategory: ngo.category };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.ngoName} (${loaderData.ngoCategory}) — Jom Bantu Subang Jaya`
          : "NGO Details — Jom Bantu",
      },
      {
        name: "description",
        content: loaderData
          ? `View live item needs and book volunteer shifts at ${loaderData.ngoName} in Subang Jaya.`
          : "Subang Jaya NGO profile and live needs list.",
      },
      {
        property: "og:title",
        content: loaderData ? `${loaderData.ngoName} — Jom Bantu` : "NGO Details — Jom Bantu",
      },
      {
        property: "og:description",
        content: "Live item needs and short volunteer slots in Subang Jaya (sample listing).",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NgoDetailPage,
});

function NgoDetailPage() {
  const { slug } = Route.useParams();
  const ngo = getNgoBySlug(slug)!;
  const { data: wishlist } = useSuspenseQuery(wishlistQueryOptions(slug));
  const { identity } = useAuth();
  const queryClient = useQueryClient();

  const [selectedItem, setSelectedItem] = useState<Tables<"ngo_wishlist_items"> | null>(null);
  const [pledgeQty, setPledgeQty] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [createdPledge, setCreatedPledge] = useState<Tables<"item_pledges"> | null>(null);

  const handlePledge = async () => {
    if (!selectedItem) return;
    if (!identity.user) {
      toast.error("Please sign in first to pledge items and receive your drop-off QR code.");
      return;
    }
    const qty = Number.parseInt(pledgeQty, 10);
    const remaining = getWishlistRemaining(
      selectedItem.quantity_needed,
      selectedItem.quantity_pledged,
    );
    if (!Number.isInteger(qty) || qty <= 0 || qty > remaining) {
      toast.error(`Enter a valid quantity between 1 and ${remaining}.`);
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("pledge_wishlist_item", {
        _wishlist_item_id: selectedItem.id,
        _ngo_name: ngo.name,
        _quantity: qty,
        _donor_name:
          identity.profile?.display_name || identity.user.email?.split("@")[0] || "Community Donor",
      });
      if (error) throw error;
      setCreatedPledge(data);
      await queryClient.invalidateQueries({ queryKey: ["ngo-wishlist", slug] });
      toast.success("Item pledge confirmed! Show your QR code at drop-off.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record pledge.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/ngos"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to 20 Subang Jaya NGOs
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-border bg-secondary">
            <img src={ngo.image} alt={ngo.name} className="aspect-[16/10] w-full object-cover" />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{ngo.category}</Badge>
            <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
              <BadgeCheck className="h-3.5 w-3.5" />
              Demo listing · not verified
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{ngo.name}</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">{ngo.summary}</p>

          <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-medium text-foreground">{ngo.neighborhood}</p>
                <p className="text-xs text-muted-foreground">{ngo.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-medium text-foreground">Drop-off Hours</p>
                <p className="text-xs text-muted-foreground">{ngo.dropoffHours}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-medium text-foreground">{ngo.coordinator}</p>
                <p className="text-xs text-muted-foreground">{ngo.whatsapp}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-medium text-foreground">Volunteer Requirements</p>
                <p className="text-xs text-muted-foreground">{ngo.requirements.join(" · ")}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-xl border border-primary/40 bg-card p-6 shadow-accent">
            <h2 className="text-lg font-semibold text-foreground">Volunteer Check-In</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Pick a day and 1–2 hour time slot for <span className="text-foreground">{ngo.defaultTask}</span>.
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {ngo.availableSlots.map((slot) => (
                <span
                  key={slot}
                  className="rounded-md border border-border bg-secondary px-2.5 py-1 text-xs text-foreground"
                >
                  {slot}
                </span>
              ))}
            </div>
            <Button asChild size="lg" className="mt-5 w-full">
              <Link to="/ngos/$slug/book" params={{ slug: ngo.slug }}>
                <CalendarPlus className="h-4 w-4" />
                Pick Day & Time Slot
              </Link>
            </Button>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Live Item Needs</h2>
              <PackageCheck className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Counts update live as donors pledge. NGO scans your QR at drop-off to confirm receipt.
            </p>

            <div className="mt-4 space-y-4">
              {wishlist.length === 0 ? (
                <p className="rounded-lg border border-border bg-secondary/50 p-4 text-xs text-muted-foreground">
                  No active item wishlist entries right now. Book a volunteer shift above or check
                  back soon.
                </p>
              ) : (
                wishlist.map((item) => {
                  const remaining = getWishlistRemaining(item.quantity_needed, item.quantity_pledged);
                  const pct = getFulfillmentRate(item.quantity_needed, item.quantity_received);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border bg-background/60 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-foreground">{item.item_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.size_or_spec ? `${item.size_or_spec} · ` : ""}
                            {item.condition}
                          </p>
                        </div>
                        {item.is_urgent && (
                          <Badge className="bg-status-urgent text-status-urgent-foreground">
                            Urgent
                          </Badge>
                        )}
                      </div>
                      <Progress value={pct} className="mt-3 h-1.5" />
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">
                          Pledged <strong className="text-foreground">{item.quantity_pledged}</strong> ·
                          Received <strong className="text-foreground">{item.quantity_received}</strong> ·
                          Still needed{" "}
                          <strong className="text-primary">
                            {remaining} {item.unit}
                          </strong>
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={remaining === 0}
                          onClick={() => {
                            setCreatedPledge(null);
                            setSelectedItem(item);
                            setPledgeQty(String(Math.min(5, remaining)));
                          }}
                        >
                          {remaining === 0 ? "Fulfilled" : "I'll bring some"}
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </motion.div>

      <Dialog
        open={selectedItem !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedItem(null);
            setCreatedPledge(null);
          }
        }}
      >
        <DialogContent>
          {createdPledge ? (
            <div className="flex flex-col items-center py-2 text-center">
              <DialogHeader>
                <DialogTitle>Your Drop-Off Pledge QR</DialogTitle>
                <DialogDescription>
                  Show this code at {ngo.name} within 3 days. Staff will scan it to log your receipt.
                </DialogDescription>
              </DialogHeader>
              <div className="my-5">
                <QrCodeSvg value={createdPledge.pledge_code} size={172} />
              </div>
              <p className="font-mono text-base font-semibold tracking-wider text-primary">
                {createdPledge.pledge_code}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {createdPledge.quantity_pledged} {createdPledge.unit} · {createdPledge.item_name}
              </p>
              <Button
                className="mt-6 w-full"
                onClick={() => {
                  setSelectedItem(null);
                  setCreatedPledge(null);
                }}
              >
                Done
              </Button>
            </div>
          ) : selectedItem ? (
            <>
              <DialogHeader>
                <DialogTitle>Pledge {selectedItem.item_name}</DialogTitle>
                <DialogDescription>
                  {selectedItem.size_or_spec} · {selectedItem.condition} · Still needed:{" "}
                  {getWishlistRemaining(
                    selectedItem.quantity_needed,
                    selectedItem.quantity_pledged,
                  )}{" "}
                  {selectedItem.unit}
                </DialogDescription>
              </DialogHeader>
              {!identity.user ? (
                <div className="space-y-4 pt-2">
                  <p className="text-sm text-muted-foreground">
                    Sign in to reserve your item count and receive a verified drop-off QR code.
                  </p>
                  <Button asChild className="w-full">
                    <Link to="/auth" search={{ next: `/ngos/${ngo.slug}` }}>
                      Sign in to Pledge
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  <div>
                    <Label htmlFor="pledge-qty">Quantity ({selectedItem.unit})</Label>
                    <Input
                      id="pledge-qty"
                      type="number"
                      min={1}
                      max={getWishlistRemaining(
                        selectedItem.quantity_needed,
                        selectedItem.quantity_pledged,
                      )}
                      value={pledgeQty}
                      onChange={(e) => setPledgeQty(e.target.value)}
                      className="mt-1.5"
                    />
                  </div>
                  <Button
                    className="w-full"
                    disabled={submitting}
                    onClick={() => void handlePledge()}
                  >
                    {submitting ? "Generating QR…" : "Confirm Item Pledge"}
                  </Button>
                </div>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
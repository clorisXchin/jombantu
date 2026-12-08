import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Lock,
  PackageCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { NgoClaudeTools } from "@/components/NgoClaudeTools";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUBANG_NGOS } from "@/data/subang-ngos";
import { TelegramPostingGuide } from "@/components/TelegramPostingGuide";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { buildDonationsCsv } from "@/lib/hulur-domain";

export const Route = createFileRoute("/ngo-dashboard")({
  head: () => ({
    meta: [
      { title: "NGO Report Dashboard — Jom Bantu" },
      {
        name: "description",
        content:
          "NGO-only report dashboard for tracking received donations, pledged quantities, volunteer hours, and Claude AI impact reporting.",
      },
      { property: "og:title", content: "NGO Report Dashboard — Jom Bantu" },
      {
        property: "og:description",
        content: "Track what and how much your Subang Jaya NGO receives with verified reports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NgoDashboardPage,
});

function NgoDashboardPage() {
  const { identity, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [scopeFilter, setScopeFilter] = useState<string>("own");

  const activeSlug =
    scopeFilter === "own"
      ? identity.ngoSlug ?? SUBANG_NGOS[0]!.slug
      : scopeFilter === "all"
        ? null
        : scopeFilter;

  const { data, isLoading } = useQuery({
    queryKey: ["ngo-dashboard-data", identity.user?.id, activeSlug],
    enabled: Boolean(identity.user && identity.isNgo),
    queryFn: async () => {
      let wishlistQuery = supabase
        .from("ngo_wishlist_items")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      let pledgesQuery = supabase
        .from("item_pledges")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      let bookingsQuery = supabase
        .from("volunteer_bookings")
        .select("*")
        .order("shift_date", { ascending: false })
        .limit(200);

      if (activeSlug) {
        wishlistQuery = wishlistQuery.eq("ngo_slug", activeSlug);
        pledgesQuery = pledgesQuery.eq("ngo_slug", activeSlug);
        bookingsQuery = bookingsQuery.eq("ngo_slug", activeSlug);
      }

      const [wRes, pRes, bRes] = await Promise.all([wishlistQuery, pledgesQuery, bookingsQuery]);
      if (wRes.error) throw wRes.error;
      if (pRes.error) throw pRes.error;
      if (bRes.error) throw bRes.error;

      return {
        wishlist: wRes.data ?? [],
        pledges: pRes.data ?? [],
        bookings: bRes.data ?? [],
      };
    },
  });

  const metrics = useMemo(() => {
    const wishlist = data?.wishlist ?? [];
    const pledges = data?.pledges ?? [];
    const bookings = data?.bookings ?? [];

    const totalNeeded = wishlist.reduce((sum, i) => sum + i.quantity_needed, 0);
    const totalPledged = wishlist.reduce((sum, i) => sum + i.quantity_pledged, 0);
    const totalReceived = wishlist.reduce((sum, i) => sum + i.quantity_received, 0);

    const confirmedShifts = bookings.filter((b) => b.status !== "cancelled").length;
    const totalVolunteerHours = bookings
      .filter((b) => b.status === "completed" || b.ngo_confirmed)
      .reduce((sum, b) => sum + Number(b.duration_hours || 0), 0);

    const countsByVolunteer = new Map<string, number>();
    for (const b of bookings) {
      if (b.status === "cancelled") continue;
      countsByVolunteer.set(b.user_id, (countsByVolunteer.get(b.user_id) ?? 0) + 1);
    }
    const uniqueVols = countsByVolunteer.size;
    const repeatVols = Array.from(countsByVolunteer.values()).filter((c) => c >= 2).length;
    const repeatRatePct = uniqueVols > 0 ? Math.round((repeatVols / uniqueVols) * 100) : 0;

    const chartData = wishlist.slice(0, 8).map((item) => ({
      name: item.item_name.length > 18 ? `${item.item_name.slice(0, 17)}…` : item.item_name,
      Needed: item.quantity_needed,
      Pledged: item.quantity_pledged,
      Received: item.quantity_received,
    }));

    const topItems = wishlist.slice(0, 8).map((item) => ({
      item_name: item.item_name,
      received: item.quantity_received,
      needed: item.quantity_needed,
      unit: item.unit,
    }));

    return {
      totalNeeded,
      totalPledged,
      totalReceived,
      confirmedShifts,
      totalVolunteerHours,
      repeatRatePct,
      chartData,
      topItems,
      pledges,
      bookings,
    };
  }, [data]);

  const handleConfirmDropOff = async (pledgeId: string, qty: number) => {
    const { error } = await supabase.rpc("confirm_pledge_received", {
      _pledge_id: pledgeId,
      _received_qty: qty,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["ngo-dashboard-data"] });
    toast.success(`Confirmed ${qty} units received and updated live wishlist totals.`);
  };

  const handleConfirmVolunteerHours = async (bookingId: string) => {
    const { error } = await supabase
      .from("volunteer_bookings")
      .update({ ngo_confirmed: true, status: "completed" })
      .eq("id", bookingId);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["ngo-dashboard-data"] });
    toast.success("Volunteer hours confirmed for verified certificate issuance.");
  };

  const handleExportCsv = () => {
    const csv = buildDonationsCsv(metrics.pledges);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jombantu-ngo-donations-${activeSlug ?? "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported donation tracking CSV.");
  };

  if (!authLoading && (!identity.user || !identity.isNgo)) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card text-primary">
          <Lock className="h-5 w-5" />
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground">
          NGO Coordinators Only
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The donation &amp; impact report dashboard is restricted to registered NGOs. Register or
          sign in through the NGO Portal with your CLBG / ROS registration ID, PIC details, and
          official link to track what and how much your NGO receives.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="shadow-accent">
            <Link to="/ngo-portal">
              <Building2 className="h-4 w-4" />
              Open NGO Portal
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/ngos">Back to NGOs</Link>
          </Button>
        </div>
      </section>
    );
  }

  const orgName = identity.ngoOrganization?.ngo_name ?? "Subang Jaya NGO Coordinator";
  const clbgId = identity.ngoOrganization?.clbg_registration_id ?? "Verified NGO";

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col justify-between gap-4 border-b border-border pb-6 lg:flex-row lg:items-end"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-primary/40 text-primary">
              NGO-Only Report Dashboard
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">{clbgId}</span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{orgName}</h1>
          {identity.ngoOrganization?.official_url && (
            <a
              href={identity.ngoOrganization.official_url}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
            >
              {identity.ngoOrganization.official_url}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select value={scopeFilter} onValueChange={setScopeFilter}>
            <SelectTrigger className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="own">My Registered NGO</SelectItem>
              <SelectItem value="all">All Subang Jaya Sample Data</SelectItem>
              {SUBANG_NGOS.slice(0, 6).map((n) => (
                <SelectItem key={n.slug} value={n.slug}>
                  {n.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </motion.div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Items Received (Verified)</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            {metrics.totalReceived}
          </p>
          <p className="mt-1 text-xs text-status-confirmed">
            of {metrics.totalNeeded} total units needed
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Items Pledged (In-Transit)</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-primary">
            {metrics.totalPledged}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {Math.max(0, metrics.totalPledged - metrics.totalReceived)} awaiting QR scan
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Verified Volunteer Hours</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            {metrics.totalVolunteerHours}h
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {metrics.confirmedShifts} booked shifts logged
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Repeat Volunteer Rate</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            {metrics.repeatRatePct}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Target pilot benchmark: 25–30%</p>
        </div>
      </div>

      <Tabs defaultValue="donations" className="mt-8">
        <TabsList>
          <TabsTrigger value="donations" className="gap-1.5">
            <PackageCheck className="h-4 w-4" />
            Donations Received
          </TabsTrigger>
          <TabsTrigger value="volunteers" className="gap-1.5">
            <Users className="h-4 w-4" />
            Volunteer Shifts
          </TabsTrigger>
          <TabsTrigger value="claude-ai" className="gap-1.5">
            <Sparkles className="h-4 w-4" />
            Claude AI Tools
          </TabsTrigger>
        </TabsList>

        <TabsContent value="donations" className="mt-6 space-y-6">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  What &amp; How Much You Received vs Needed
                </h2>
                <p className="text-xs text-muted-foreground">
                  Live comparison of item counts across your active wishlist.
                </p>
              </div>
              <BarChart3 className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-6 h-[270px] w-full">
              {metrics.chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No wishlist items recorded for this scope yet. Use the Claude AI Needs Parser tab
                  to add your first items.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    />
                    <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                    <Bar dataKey="Needed" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Pledged" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Received" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                In-Kind Donation Receipt Ledger
              </h2>
              <p className="text-xs text-muted-foreground">
                Confirm donor QR drop-offs to update verified received quantities.
              </p>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Donor</TableHead>
                    <TableHead>Pledged</TableHead>
                    <TableHead>Received</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        Loading ledger…
                      </TableCell>
                    </TableRow>
                  ) : metrics.pledges.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        No item pledges recorded yet. Switch scope to &ldquo;All Subang Jaya Sample
                        Data&rdquo; to inspect sample tracking entries.
                      </TableCell>
                    </TableRow>
                  ) : (
                    metrics.pledges.map((pledge) => (
                      <TableRow key={pledge.id}>
                        <TableCell className="font-medium text-foreground">
                          {pledge.item_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{pledge.category}</TableCell>
                        <TableCell>{pledge.donor_name}</TableCell>
                        <TableCell>
                          {pledge.quantity_pledged} {pledge.unit}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground">
                          {pledge.quantity_received} {pledge.unit}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-primary">
                          {pledge.pledge_code}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              pledge.status === "received"
                                ? "border-status-confirmed text-status-confirmed"
                                : "border-primary/50 text-primary"
                            }
                          >
                            {pledge.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {pledge.status !== "received" ? (
                            <Button
                              size="sm"
                              onClick={() =>
                                void handleConfirmDropOff(pledge.id, pledge.quantity_pledged)
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Confirm Drop-Off
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Verified</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="volunteers" className="mt-6">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">Volunteer Attendance Log</h2>
              <p className="text-xs text-muted-foreground">
                Confirm completed shifts so volunteer hours count toward verified certificates.
              </p>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Volunteer</TableHead>
                    <TableHead>NGO / Task</TableHead>
                    <TableHead>Date &amp; Slot</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Confirmation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {metrics.bookings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                        No volunteer shift bookings yet for this scope.
                      </TableCell>
                    </TableRow>
                  ) : (
                    metrics.bookings.map((b) => (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium text-foreground">
                          {b.volunteer_name || b.volunteer_email}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {b.ngo_name} · {b.task_title}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {b.shift_date} · {b.time_slot}
                        </TableCell>
                        <TableCell>{b.duration_hours}h</TableCell>
                        <TableCell>
                          <Badge variant="outline">{b.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {b.ngo_confirmed ? (
                            <span className="text-xs font-medium text-status-confirmed">
                              Confirmed
                            </span>
                          ) : b.status === "cancelled" ? (
                            <span className="text-xs text-muted-foreground">Cancelled</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleConfirmVolunteerHours(b.id)}
                            >
                              Confirm Hours
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="claude-ai" className="mt-6">
          <NgoClaudeTools
            ngoSlug={activeSlug ?? identity.ngoSlug ?? SUBANG_NGOS[0]!.slug}
            ngoName={orgName}
            clbgId={clbgId}
            totalReceivedUnits={metrics.totalReceived}
            totalPledgedUnits={metrics.totalPledged}
            totalVolunteerHours={metrics.totalVolunteerHours}
            confirmedShifts={metrics.confirmedShifts}
            repeatRatePct={metrics.repeatRatePct}
            topItems={metrics.topItems}
          />
        </TabsContent>
      </Tabs>

      <TelegramPostingGuide className="mt-10" />
    </section>
  );
}
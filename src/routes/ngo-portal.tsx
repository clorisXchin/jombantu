import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import { Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { TelegramPostingGuide } from "@/components/TelegramPostingGuide";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { NGO_CATEGORIES, SUBANG_NGOS, type NgoCategory } from "@/data/subang-ngos";
import { AUTH_QUERY_KEY, useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { registerNgoPortalAccount } from "@/lib/hulur.functions";

const PENDING_NGO_STORAGE_KEY = "hulur_pending_ngo_registration";

export const Route = createFileRoute("/ngo-portal")({
  head: () => ({
    meta: [
      { title: "NGO Portal Registration & Sign In — Hulur" },
      {
        name: "description",
        content:
          "Register your NGO with CLBG/ROS registration ID, PIC details, and official links to access the NGO-only donation and volunteer report dashboard.",
      },
      { property: "og:title", content: "NGO Portal — Hulur Subang Jaya" },
      {
        property: "og:description",
        content: "Dedicated NGO coordinator portal for tracking received donations and volunteer hours.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NgoPortalPage,
});

function NgoPortalPage() {
  const { identity } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const registerNgoFn = useServerFn(registerNgoPortalAccount);

  const [tab, setTab] = useState<"register" | "login">("register");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regPassword, setRegPassword] = useState("");

  const [ngoName, setNgoName] = useState("");
  const [existingNgoSlug, setExistingNgoSlug] = useState("new");
  const [category, setCategory] = useState<NgoCategory>("Community Welfare");
  const [clbgRegistrationId, setClbgRegistrationId] = useState("");
  const [picName, setPicName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [officialUrl, setOfficialUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [awaitingEmailConfirm, setAwaitingEmailConfirm] = useState(false);

  useEffect(() => {
    if (identity.user?.email && !email) {
      setEmail(identity.user.email);
    }
    try {
      const raw = window.sessionStorage.getItem(PENDING_NGO_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Record<string, string>;
        if (saved["ngoName"]) setNgoName(saved["ngoName"]);
        if (saved["clbgRegistrationId"]) setClbgRegistrationId(saved["clbgRegistrationId"]);
        if (saved["picName"]) setPicName(saved["picName"]);
        if (saved["phone"]) setPhone(saved["phone"]);
        if (saved["email"]) setEmail(saved["email"]);
        if (saved["description"]) setDescription(saved["description"]);
        if (saved["officialUrl"]) setOfficialUrl(saved["officialUrl"]);
        if (saved["existingNgoSlug"]) setExistingNgoSlug(saved["existingNgoSlug"]);
      }
    } catch {
      // ignore storage read errors
    }
  }, [identity.user?.email, email]);

  const handleExistingNgoPick = (value: string) => {
    setExistingNgoSlug(value);
    if (value !== "new") {
      const found = SUBANG_NGOS.find((n) => n.slug === value);
      if (found) {
        setNgoName(found.name);
        setCategory(found.category);
        setClbgRegistrationId(found.registrationNo);
        setPicName(found.coordinator);
        setPhone(found.whatsapp);
        setDescription(found.summary);
      }
    }
  };

  const submitNgoRegistrationDetails = async () => {
    await registerNgoFn({
      data: {
        ngoName: ngoName.trim(),
        category,
        clbgRegistrationId: clbgRegistrationId.trim(),
        picName: picName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        description: description.trim(),
        officialUrl: officialUrl.trim(),
        ...(existingNgoSlug !== "new" ? { existingNgoSlug } : {}),
      },
    });
    window.sessionStorage.removeItem(PENDING_NGO_STORAGE_KEY);
    await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    toast.success("NGO Portal account activated! Redirecting to your report dashboard.");
    await navigate({ to: "/ngo-dashboard" });
  };

  const handleNgoRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (identity.user) {
        await submitNgoRegistrationDetails();
        return;
      }
      if (regPassword.length < 6) {
        toast.error("Password must be at least 6 characters.");
        return;
      }
      window.sessionStorage.setItem(
        PENDING_NGO_STORAGE_KEY,
        JSON.stringify({
          ngoName,
          category,
          clbgRegistrationId,
          picName,
          phone,
          email,
          description,
          officialUrl,
          existingNgoSlug,
        }),
      );
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: regPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/ngo-portal`,
          data: { full_name: picName.trim() },
        },
      });
      if (error) throw error;
      if (data.session) {
        await submitNgoRegistrationDetails();
      } else {
        setAwaitingEmailConfirm(true);
        toast.success("Check your email to confirm your NGO account, then sign in below.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not register NGO account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNgoLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });

      const rawPending = window.sessionStorage.getItem(PENDING_NGO_STORAGE_KEY);
      if (rawPending) {
        setTab("register");
        toast.info("Signed in! Click Complete NGO Registration to finalize your organization.");
        return;
      }
      await navigate({ to: "/ngo-dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (identity.isNgo) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-status-confirmed" />
        <h1 className="mt-4 text-3xl font-semibold text-foreground">NGO Portal Active</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Signed in for{" "}
          <strong className="text-foreground">
            {identity.ngoOrganization?.ngo_name ?? "your verified NGO"}
          </strong>{" "}
          ({identity.ngoOrganization?.clbg_registration_id}).
        </p>
        <Button asChild size="lg" className="mt-6 shadow-accent">
          <Link to="/ngo-dashboard">Open NGO Report Dashboard</Link>
        </Button>
        <TelegramPostingGuide className="mt-10" />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">NGO Portal</h1>
            <p className="text-xs text-muted-foreground">
              Dedicated registration and login for NGOs managing Subang Jaya reports &amp; donations.
            </p>
          </div>
        </div>

        {awaitingEmailConfirm ? (
          <div className="mt-6 rounded-lg border border-primary/40 bg-primary/10 p-5">
            <h2 className="text-base font-semibold text-foreground">Confirm your official email</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              We sent a verification link to <strong className="text-foreground">{email}</strong>.
              Click the link, then return here to complete your NGO activation and unlock the report
              dashboard.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setAwaitingEmailConfirm(false);
                setTab("login");
              }}
            >
              Go to NGO Sign In
            </Button>
          </div>
        ) : (
          <Tabs value={tab} onValueChange={(v) => setTab(v as "register" | "login")} className="mt-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="register">Register NGO Account</TabsTrigger>
              <TabsTrigger value="login">NGO Sign In</TabsTrigger>
            </TabsList>

            <TabsContent value="register" className="mt-6">
              <form onSubmit={(e) => void handleNgoRegister(e)} className="space-y-4">
                <div>
                  <Label htmlFor="ngo-link-existing">Link to Subang Jaya listing (optional)</Label>
                  <Select value={existingNgoSlug} onValueChange={handleExistingNgoPick}>
                    <SelectTrigger id="ngo-link-existing" className="mt-1.5">
                      <SelectValue placeholder="Register a new Subang Jaya NGO" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">Register a new NGO</SelectItem>
                      {SUBANG_NGOS.map((n) => (
                        <SelectItem key={n.slug} value={n.slug}>
                          {n.name} ({n.neighborhood})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ngo-name">NGO Name *</Label>
                    <Input
                      id="ngo-name"
                      required
                      value={ngoName}
                      onChange={(e) => setNgoName(e.target.value)}
                      placeholder="e.g., Rumah Seri Kasih Subang"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ngo-clbg">CLBG / ROS Registration ID *</Label>
                    <Input
                      id="ngo-clbg"
                      required
                      value={clbgRegistrationId}
                      onChange={(e) => setClbgRegistrationId(e.target.value)}
                      placeholder="e.g., 201801012345 (CLBG) or PPM-..."
                      className="mt-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ngo-pic">Owner / Person-in-Charge Name *</Label>
                    <Input
                      id="ngo-pic"
                      required
                      value={picName}
                      onChange={(e) => setPicName(e.target.value)}
                      placeholder="Full name of PIC"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ngo-phone">Phone Number *</Label>
                    <Input
                      id="ngo-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+60 12-345 6789"
                      className="mt-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ngo-category">Category *</Label>
                    <Select
                      value={category}
                      onValueChange={(v) => setCategory(v as NgoCategory)}
                    >
                      <SelectTrigger id="ngo-category" className="mt-1.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {NGO_CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="ngo-url">Official Website / Social Link *</Label>
                    <Input
                      id="ngo-url"
                      type="url"
                      required
                      value={officialUrl}
                      onChange={(e) => setOfficialUrl(e.target.value)}
                      placeholder="https://yourngo.org.my"
                      className="mt-1.5"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="ngo-desc">NGO Description *</Label>
                  <Textarea
                    id="ngo-desc"
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Briefly describe your beneficiaries, Subang Jaya location, and ongoing needs..."
                    className="mt-1.5 min-h-[88px]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ngo-email">Official Email *</Label>
                    <Input
                      id="ngo-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="coordinator@ngo.org.my"
                      className="mt-1.5"
                    />
                  </div>
                  {!identity.user && (
                    <div>
                      <Label htmlFor="ngo-password">Account Password *</Label>
                      <Input
                        id="ngo-password"
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="mt-1.5"
                      />
                    </div>
                  )}
                </div>

                <Button type="submit" size="lg" className="mt-2 w-full shadow-accent" disabled={submitting}>
                  <ShieldCheck className="h-4 w-4" />
                  {submitting
                    ? "Registering NGO…"
                    : identity.user
                      ? "Complete NGO Portal Registration"
                      : "Create NGO Portal Account"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="login" className="mt-6">
              <form onSubmit={(e) => void handleNgoLogin(e)} className="space-y-4">
                <div>
                  <Label htmlFor="ngo-login-email">NGO Official Email</Label>
                  <Input
                    id="ngo-login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="coordinator@ngo.org.my"
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="ngo-login-password">Password</Label>
                  <Input
                    id="ngo-login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <Button type="submit" size="lg" className="w-full shadow-accent" disabled={submitting}>
                  {submitting ? "Signing in…" : "Sign In to NGO Dashboard"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </motion.div>

      <TelegramPostingGuide className="mt-6" />
    </section>
  );
}
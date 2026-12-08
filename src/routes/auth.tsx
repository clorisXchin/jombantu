import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Building2, MailCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AUTH_QUERY_KEY } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { completeSignUp } from "@/lib/auth-helpers";
import { supabase } from "@/integrations/supabase/client";
import { isSafeRelativeRedirect } from "@/lib/hulur-domain";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { next: string | undefined } => ({
    next: typeof search["next"] === "string" ? search["next"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Volunteer Sign In — Jom Bantu" },
      { name: "description", content: "Sign in to Jom Bantu to book Subang Jaya volunteer shifts and track your verified hours." },
      { property: "og:title", content: "Volunteer Sign In — Jom Bantu" },
      { property: "og:description", content: "Book short Subang Jaya volunteer slots and pledge live NGO items." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VolunteerAuthPage,
});

function VolunteerAuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const redirectTarget = isSafeRelativeRedirect(next) ? next : "/calendar";

  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState("");

  const handleOAuth = async (provider: "lovable") => {
    window.sessionStorage.setItem("hulur_post_auth_next", redirectTarget);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    if (result.redirected) return;
    await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    await navigate({ to: redirectTarget });
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Password reset link sent. Check your inbox.");
        setMode("signin");
        return;
      }

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: displayName.trim() },
          },
        });
        if (error) throw error;
        const outcome = await completeSignUp(email.trim(), password, Boolean(data.session));
        if (outcome === "check-email") {
          setPendingConfirmEmail(email.trim());
          toast.success("Check your email to confirm your account.");
          return;
        }
        await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
        await navigate({ to: redirectTarget });
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      await navigate({ to: redirectTarget });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Volunteer Check-In
        </h1>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Book short slots, track your calendar, and earn verified hours in Subang Jaya.
        </p>

        {pendingConfirmEmail ? (
          <div className="mt-6 rounded-lg border border-border bg-muted/40 p-5 text-center">
            <MailCheck className="mx-auto h-8 w-8 text-primary" />
            <h2 className="mt-3 text-base font-semibold text-foreground">Confirm your email</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              We sent a confirmation link to{" "}
              <strong className="text-foreground">{pendingConfirmEmail}</strong>. Click it, then
              sign in with your email and password.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4 w-full"
              onClick={() => {
                setPendingConfirmEmail("");
                setMode("signin");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleOAuth("lovable")}
                className="h-10 w-full"
              >
                <LovableMark className="h-[18px] w-[18px]" />
                Continue with Lovable
              </Button>
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[11px] text-muted-foreground uppercase">or email</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            {mode === "forgot" ? (
              <form noValidate onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
                <div>
                  <Label htmlFor="reset-email">Account Email</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  Send Reset Link
                </Button>
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className="block w-full text-center text-xs text-muted-foreground hover:text-foreground"
                >
                  Back to sign in
                </button>
              </form>
            ) : (
              <Tabs value={mode} onValueChange={(v) => setMode(v as "signin" | "signup")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">Sign In</TabsTrigger>
                  <TabsTrigger value="signup">Create Account</TabsTrigger>
                </TabsList>
                <TabsContent value="signin" className="mt-4">
                  <form noValidate onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                    <div>
                      <Label htmlFor="signin-email">Email</Label>
                      <Input
                        id="signin-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="signin-password">Password</Label>
                      <Input
                        id="signin-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>
                    <Button type="submit" className="w-full shadow-accent" disabled={submitting}>
                      {submitting ? "Signing in…" : "Sign In"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setMode("forgot")}
                      className="block w-full text-center text-xs text-muted-foreground hover:text-foreground"
                    >
                      Forgot password?
                    </button>
                  </form>
                </TabsContent>
                <TabsContent value="signup" className="mt-4">
                  <form noValidate onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                    <div>
                      <Label htmlFor="signup-name">Full Name</Label>
                      <Input
                        id="signup-name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Aiman Hakim"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="signup-email">Email</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="signup-password">Password</Label>
                      <Input
                        id="signup-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>
                    <Button type="submit" className="w-full shadow-accent" disabled={submitting}>
                      {submitting ? "Creating account…" : "Create Volunteer Account"}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            )}
          </>
        )}

        <div className="mt-6 border-t border-border pt-5 text-center">
          <p className="text-xs text-muted-foreground">Representing a Subang Jaya NGO?</p>
          <Button asChild variant="ghost" size="sm" className="mt-1.5 text-primary">
            <Link to="/ngo-portal">
              <Building2 className="h-3.5 w-3.5" />
              Register or Log In via NGO Portal
            </Link>
          </Button>
        </div>
      </motion.div>
    </section>
  );
}
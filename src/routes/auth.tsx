import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Building2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AUTH_QUERY_KEY } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { isSafeRelativeRedirect } from "@/lib/hulur-domain";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { next: string | undefined } => ({
    next: typeof search["next"] === "string" ? search["next"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Volunteer Sign In — Hulur" },
      { name: "description", content: "Sign in to Hulur to book Subang Jaya volunteer shifts and track your verified hours." },
      { property: "og:title", content: "Volunteer Sign In — Hulur" },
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
  const [confirmSent, setConfirmSent] = useState(false);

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
            emailRedirectTo: window.location.origin,
            data: { full_name: displayName.trim() },
          },
        });
        if (error) throw error;
        if (data.session) {
          await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
          await navigate({ to: redirectTarget });
        } else {
          setConfirmSent(true);
        }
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

        {confirmSent ? (
          <div className="mt-6 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm text-foreground">
            Check your email (<span className="font-medium">{email}</span>) and click the
            confirmation link to activate your volunteer account.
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
              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
                <div>
                  <Label htmlFor="reset-email">Account Email</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    required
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
                  <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                    <div>
                      <Label htmlFor="signin-email">Email</Label>
                      <Input
                        id="signin-email"
                        type="email"
                        required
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
                        required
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
                  <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                    <div>
                      <Label htmlFor="signup-name">Full Name</Label>
                      <Input
                        id="signup-name"
                        required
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
                        required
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
                        required
                        minLength={6}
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
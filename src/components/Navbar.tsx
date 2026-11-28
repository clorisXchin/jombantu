import { Link, useRouterState } from "@tanstack/react-router";
import { Building2, Calendar, Compass, LogOut, MapPin, Menu, ShieldCheck, User, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Map", icon: MapPin },
  { to: "/ngos", label: "Subang NGOs", icon: Compass },
  { to: "/calendar", label: "My Calendar", icon: Calendar },
  { to: "/ngo-dashboard", label: "NGO Reports", icon: ShieldCheck },
] as const;

export function Navbar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { identity, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-semibold tracking-tight text-primary-foreground shadow-accent">
            H
          </span>
          <span className="text-base font-semibold tracking-tight text-foreground">Hulur</span>
          <span className="hidden rounded border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-block">
            Subang Jaya
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const isActive = to === "/" ? pathname === "/" : pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4 text-primary" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {identity.user ? (
            <>
              <Link
                to={identity.isNgo ? "/ngo-dashboard" : "/calendar"}
                className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
              >
                {identity.isNgo ? (
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <User className="h-3.5 w-3.5 text-primary" />
                )}
                <span className="max-w-[140px] truncate">
                  {identity.ngoOrganization?.ngo_name ??
                    identity.profile?.display_name ??
                    identity.user.email}
                </span>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/ngo-portal">NGO Portal</Link>
              </Button>
              <Button size="sm" asChild className="shadow-accent">
                <Link to="/auth" search={{ next: undefined }}>
                  Volunteer Login
                </Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary"
              >
                <Icon className="h-4 w-4 text-primary" />
                {label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            {identity.user ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileOpen(false);
                  void signOut();
                }}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            ) : (
              <>
                <Button variant="outline" size="sm" asChild onClick={() => setMobileOpen(false)}>
                  <Link to="/ngo-portal">NGO Portal</Link>
                </Button>
                <Button size="sm" asChild onClick={() => setMobileOpen(false)}>
                  <Link to="/auth" search={{ next: undefined }}>
                    Volunteer Login
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
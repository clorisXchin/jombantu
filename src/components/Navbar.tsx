import { Link, useRouterState } from "@tanstack/react-router";
import { Building2, Calendar, Compass, HandHeart, LogOut, MapPin, ShieldCheck, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Map", mobileLabel: "Home", icon: MapPin },
  { to: "/slots", label: "Volunteer slots", mobileLabel: "Slots", icon: HandHeart },
  { to: "/ngos", label: "Subang NGOs", mobileLabel: "NGOs", icon: Compass },
  { to: "/calendar", label: "My Calendar", mobileLabel: "Calendar", icon: Calendar },
  { to: "/ngo-dashboard", label: "NGO Reports", mobileLabel: "NGO", icon: ShieldCheck },
] as const;

export function Navbar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { identity, signOut } = useAuth();
  const accountPath = identity.isNgo ? "/ngo-dashboard" : "/calendar";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold tracking-tight text-primary-foreground shadow-accent">
              JB
            </span>
            <span className="truncate text-base font-semibold tracking-tight text-foreground">Jom Bantu</span>
            <span className="hidden rounded-full border border-border bg-card/70 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-block">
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
                    "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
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
                  to={accountPath}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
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

          {identity.user ? (
            <Button asChild variant="outline" size="icon" className="rounded-full bg-card/70 md:hidden">
              <Link to={accountPath} aria-label="Open my account">
                {identity.isNgo ? <Building2 className="h-4 w-4" /> : <User className="h-4 w-4" />}
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" size="icon" className="rounded-full bg-card/70 md:hidden">
              <Link to="/auth" search={{ next: undefined }} aria-label="Volunteer login">
                <User className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </header>

      <nav
        className="fixed inset-x-3 bottom-3 z-50 grid grid-cols-5 rounded-2xl border border-border/80 bg-card/90 p-1.5 shadow-lg backdrop-blur-xl md:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map(({ to, mobileLabel, icon: Icon }) => {
          const mobilePath = to === "/ngo-dashboard" && !identity.isNgo ? "/ngo-portal" : to;
          const isActive =
            to === "/"
              ? pathname === "/"
              : to === "/ngo-dashboard"
                ? pathname.startsWith("/ngo-dashboard") || pathname.startsWith("/ngo-portal")
                : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={mobilePath}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
              )}
            >
              <Icon className={cn("h-5 w-5 shrink-0", !isActive && "text-primary")} />
              <span className="truncate">{mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

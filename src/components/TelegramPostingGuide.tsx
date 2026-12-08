import { Link } from "@tanstack/react-router";
import { Send } from "lucide-react";

import { LinkTelegramCard } from "@/components/LinkTelegramCard";
import { Button } from "@/components/ui/button";

const COMMANDS = [
  { cmd: "/post", text: "Post a new volunteer slot (8 quick questions)." },
  { cmd: "/mylistings", text: "See your upcoming slots and who has booked." },
  { cmd: "/manage", text: "Edit or remove a slot." },
] as const;

export function TelegramPostingGuide({ className }: { className?: string }) {
  return (
    <section
      aria-labelledby="telegram-guide-heading"
      className={`rounded-xl border border-border bg-card p-6 text-left sm:p-8 ${className ?? ""}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Send className="h-5 w-5" />
        </span>
        <div>
          <h2 id="telegram-guide-heading" className="text-lg font-semibold tracking-tight text-foreground">
            Post volunteer slots from Telegram
          </h2>
          <p className="text-xs text-muted-foreground">
            Slots you post in the bot appear on the{" "}
            <Link to="/slots" className="font-medium text-primary hover:underline">
              Volunteer slots
            </Link>{" "}
            page.
          </p>
        </div>
      </div>

      <ol className="mt-5 space-y-3 text-sm text-foreground">
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            1
          </span>
          <span>
            Message <strong>@JomBantu_bot</strong> on Telegram.
          </span>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            2
          </span>
          <div className="min-w-0 flex-1 space-y-3">
            <p>
              Get your link code below, then send{" "}
              <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">/start CODE</code> to the bot. Telegram
              will then post slots for this same NGO.
            </p>
            <LinkTelegramCard />
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            3
          </span>
          <span>Use these commands:</span>
        </li>
      </ol>

      <ul className="mt-3 space-y-2 pl-9 text-sm">
        {COMMANDS.map(({ cmd, text }) => (
          <li key={cmd} className="flex flex-wrap gap-x-2">
            <code className="rounded bg-secondary px-1.5 py-0.5 text-xs font-medium text-foreground">{cmd}</code>
            <span className="text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>

      <Button asChild size="lg" className="mt-6 w-full shadow-accent sm:w-auto">
        <a href="https://t.me/JomBantu_bot" target="_blank" rel="noreferrer">
          <Send className="h-4 w-4" />
          Open @JomBantu_bot
        </a>
      </Button>

      {/* TODO(Jom Bantu team): replace this placeholder with your real contact details. */}
      <p className="mt-5 rounded-md border border-dashed border-primary/50 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
        Need help linking Telegram? Contact the Jom Bantu team: <strong>[CONTACT DETAILS PLACEHOLDER]</strong>
      </p>
    </section>
  );
}

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, Send } from "lucide-react";
import { toast } from "sonner";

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
import { useAuth } from "@/hooks/use-auth";
import { NGO_CATEGORIES, type JomBantuCategory } from "@/integrations/jombantu/client";
import {
  botCategoryFor,
  telegramStartLink,
  useNewLinkCode,
  useTelegramLinkStatus,
} from "@/lib/telegram-link";

/** Shown to a signed-in NGO: makes a one-time code that links their Telegram to this NGO. */
export function LinkTelegramCard() {
  const { identity } = useAuth();
  const org = identity?.ngoOrganization ?? null;

  const [category, setCategory] = useState<JomBantuCategory | "">("");
  const [address, setAddress] = useState("");
  const newCode = useNewLinkCode();
  const code = newCode.data;
  const status = useTelegramLinkStatus(Boolean(org), Boolean(code));

  useEffect(() => {
    if (org && !category) setCategory(botCategoryFor(org.category));
  }, [org, category]);

  // Once the bot links the account, refresh the status line.
  const linked = status.data?.telegram_linked ?? false;
  const justLinked = Boolean(code) && !code?.telegram_linked && linked;

  if (!org) {
    return (
      <p className="text-sm text-muted-foreground">
        Sign in or register your NGO on this page, then your link code appears here.
      </p>
    );
  }

  const getCode = () => {
    if (!category) {
      toast.error("Please choose a category.");
      return;
    }
    newCode.mutate(
      { category, address },
      { onError: (err) => toast.error(err instanceof Error ? err.message : "Something went wrong.") },
    );
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Couldn't copy. Please type it instead.");
    }
  };

  if (justLinked) {
    return (
      <div className="rounded-lg border border-status-confirmed/40 bg-status-confirmed/10 p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <CheckCircle2 className="h-4 w-4 text-status-confirmed" />
          Telegram is linked to {org.ngo_name}.
        </p>
        <p className="mt-1 text-muted-foreground">Send /post in the bot to create your first slot.</p>
      </div>
    );
  }

  if (code) {
    const expires = new Date(code.expires_at).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kuala_Lumpur",
    });
    return (
      <div className="rounded-lg border border-primary/40 bg-primary/5 p-4">
        <p className="text-xs text-muted-foreground">Your link code for {code.ngo_name}</p>
        <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.3em] text-foreground">{code.code}</p>
        <p className="mt-1 text-xs text-muted-foreground">Works once, until {expires} (Malaysia time).</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button asChild className="shadow-accent">
            <a href={telegramStartLink(code.code)} target="_blank" rel="noreferrer">
              <Send className="h-4 w-4" />
              Link in Telegram
            </a>
          </Button>
          <Button variant="outline" onClick={() => copy(`/start ${code.code}`)}>
            <Copy className="h-4 w-4" />
            Copy /start {code.code}
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Tap <strong>Start</strong> in Telegram. This box turns green once you're linked.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-background p-4">
      {linked && (
        <p className="flex items-center gap-2 text-sm text-foreground">
          <CheckCircle2 className="h-4 w-4 text-status-confirmed" />
          Telegram is already linked. Get a new code only to link a different account.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="tg-category">Category in Telegram</Label>
          <Select value={category} onValueChange={(v) => setCategory(v as JomBantuCategory)}>
            <SelectTrigger id="tg-category" className="mt-1.5">
              <SelectValue placeholder="Choose a category" />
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
          <Label htmlFor="tg-address">Address (optional)</Label>
          <Input
            id="tg-address"
            className="mt-1.5"
            maxLength={200}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. SS15, Subang Jaya"
          />
        </div>
      </div>
      <Button onClick={getCode} disabled={newCode.isPending} className="w-full sm:w-auto">
        {newCode.isPending ? "Getting code…" : linked ? "Get a new link code" : "Get my link code"}
      </Button>
    </div>
  );
}

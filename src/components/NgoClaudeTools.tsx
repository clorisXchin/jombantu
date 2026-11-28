import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, FileText, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  draftImpactReportWithClaude,
  parseWhatsAppNeedsWithClaude,
  type ParsedWishlistItem,
} from "@/lib/hulur.functions";

interface NgoClaudeToolsProps {
  ngoSlug: string;
  ngoName: string;
  clbgId: string;
  totalReceivedUnits: number;
  totalPledgedUnits: number;
  totalVolunteerHours: number;
  confirmedShifts: number;
  repeatRatePct: number;
  topItems: Array<{ item_name: string; received: number; needed: number; unit: string }>;
}

export function NgoClaudeTools({
  ngoSlug,
  ngoName,
  clbgId,
  totalReceivedUnits,
  totalPledgedUnits,
  totalVolunteerHours,
  confirmedShifts,
  repeatRatePct,
  topItems,
}: NgoClaudeToolsProps) {
  const queryClient = useQueryClient();
  const parseNeedsFn = useServerFn(parseWhatsAppNeedsWithClaude);
  const draftReportFn = useServerFn(draftImpactReportWithClaude);

  const [rawWhatsApp, setRawWhatsApp] = useState(
    "Salam semua, bulan ni kami perlukan pampers dewasa size L 25 pek (urgent), susu tepung Ensure 12 tin, beras 5kg 20 kampit, dan buku latihan A4 40 buah.",
  );
  const [parsing, setParsing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [draftItems, setDraftItems] = useState<ParsedWishlistItem[]>([]);

  const [draftingReport, setDraftingReport] = useState(false);
  const [reportMarkdown, setReportMarkdown] = useState("");

  const handleParseWhatsApp = async () => {
    if (rawWhatsApp.trim().length < 5) {
      toast.error("Paste a WhatsApp needs message first.");
      return;
    }
    setParsing(true);
    try {
      const res = await parseNeedsFn({
        data: { rawMessage: rawWhatsApp, ngoName },
      });
      setDraftItems(res.items);
      toast.success(`Claude extracted ${res.items.length} structured items. Review before publishing.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not parse needs message.");
    } finally {
      setParsing(false);
    }
  };

  const handlePublishItems = async () => {
    if (draftItems.length === 0) return;
    setPublishing(true);
    try {
      const rows = draftItems.map((item) => ({
        ngo_slug: ngoSlug,
        item_name: item.item_name,
        category: item.category,
        size_or_spec: item.size_or_spec,
        condition: item.condition,
        unit: item.unit,
        quantity_needed: item.quantity_needed,
        is_urgent: item.is_urgent,
      }));
      const { error } = await supabase.from("ngo_wishlist_items").insert(rows);
      if (error) throw error;
      setDraftItems([]);
      await queryClient.invalidateQueries({ queryKey: ["ngo-dashboard-data"] });
      await queryClient.invalidateQueries({ queryKey: ["ngo-wishlist", ngoSlug] });
      toast.success(`Published ${rows.length} live wishlist items for ${ngoName}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish items.");
    } finally {
      setPublishing(false);
    }
  };

  const handleDraftReport = async () => {
    setDraftingReport(true);
    try {
      const res = await draftReportFn({
        data: {
          ngoName,
          clbgId,
          totalReceivedUnits,
          totalPledgedUnits,
          totalVolunteerHours,
          confirmedShifts,
          repeatRatePct,
          topItems,
        },
      });
      setReportMarkdown(res.reportMarkdown);
      toast.success("Claude drafted your bilingual English & BM impact report.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not draft impact report.");
    } finally {
      setDraftingReport(false);
    }
  };

  const handleCopyReport = async () => {
    if (!reportMarkdown) return;
    await navigator.clipboard.writeText(reportMarkdown);
    toast.success("Impact report copied to clipboard.");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">AI WhatsApp Needs Parser</h3>
          <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
            <Sparkles className="h-3 w-3" />
            Claude Sonnet 5.5
          </Badge>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Paste an informal BM or English WhatsApp list. Claude extracts structured quantities,
          sizes, and conditions for your approval before publishing.
        </p>

        <Textarea
          value={rawWhatsApp}
          onChange={(e) => setRawWhatsApp(e.target.value)}
          className="mt-4 min-h-[110px]"
          placeholder="Paste coordinator WhatsApp message..."
        />

        <Button
          className="mt-3 w-full"
          disabled={parsing}
          onClick={() => void handleParseWhatsApp()}
        >
          <Sparkles className="h-4 w-4" />
          {parsing ? "Parsing with Claude…" : "Extract Structured Wishlist"}
        </Button>

        {draftItems.length > 0 && (
          <div className="mt-5 space-y-2.5 border-t border-border pt-4">
            <p className="text-xs font-medium text-foreground">
              Review Extracted Items ({draftItems.length})
            </p>
            {draftItems.map((item, idx) => (
              <div
                key={`${item.item_name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {item.item_name} × {item.quantity_needed} {item.unit}
                  </p>
                  <p className="text-muted-foreground">
                    {item.category} · {item.size_or_spec || "Standard"} · {item.condition}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${item.item_name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <Button
              size="sm"
              className="w-full"
              disabled={publishing}
              onClick={() => void handlePublishItems()}
            >
              <Check className="h-4 w-4" />
              {publishing ? "Publishing…" : "Confirm & Publish to Live Wishlist"}
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">
            AI Bilingual Impact Report (EN / BM)
          </h3>
          <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
            <FileText className="h-3 w-3" />
            ROS Audit Ready
          </Badge>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Generate an English and Bahasa Melayu summary from your exact received items and verified
          volunteer hours for donors, CSR partners, and ROS audits.
        </p>

        <div className="mt-4 flex gap-2">
          <Button
            className="flex-1"
            disabled={draftingReport}
            onClick={() => void handleDraftReport()}
          >
            <Sparkles className="h-4 w-4" />
            {draftingReport ? "Drafting with Claude…" : "Draft Report with Claude"}
          </Button>
          {reportMarkdown && (
            <Button variant="outline" onClick={() => void handleCopyReport()}>
              <Copy className="h-4 w-4" />
              Copy
            </Button>
          )}
        </div>

        {reportMarkdown ? (
          <div className="mt-4 max-h-[300px] overflow-y-auto rounded-lg border border-border bg-background p-4 text-xs leading-relaxed whitespace-pre-wrap text-foreground">
            {reportMarkdown}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            Your bilingual report will appear here for coordinator review before sharing.
          </div>
        )}
      </div>
    </div>
  );
}
import { cn } from "@/lib/utils";

/**
 * Marks the 20 NGOs in src/data/subang-ngos.ts as sample/demo data.
 * They are not real, verified organisations.
 */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      title="Sample listing for the demo. Not a real, verified NGO."
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border border-dashed border-muted-foreground/50 bg-background/90 px-2 py-0.5 text-[11px] font-medium text-muted-foreground",
        className,
      )}
    >
      Sample
    </span>
  );
}

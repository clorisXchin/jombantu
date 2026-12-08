// Gets a one-time Telegram link code for the signed-in NGO.
// The website and the bot share one Supabase project, so this calls database functions
// (docs/bot-db/website-tables-part3.sql) that only act for the signed-in user.
import { useMutation, useQuery } from "@tanstack/react-query";

import { NGO_CATEGORIES, type JomBantuCategory } from "@/integrations/jombantu/client";
import { supabase } from "@/integrations/supabase/client";

export const BOT_USERNAME = "JomBantu_bot";

/** Website categories → the 6 bot categories. "Community Welfare" has no match, so the NGO picks. */
const CATEGORY_MAP: Record<string, JomBantuCategory> = {
  "Animal Shelter": "Animal shelter",
  "Children's Home": "Children's home",
  "Elderly Care": "Elderly home",
  "Food Bank & Soup Kitchen": "Food bank",
  "Flood Relief": "Flood relief",
};

export function botCategoryFor(websiteCategory: string | null | undefined): JomBantuCategory | "" {
  if (!websiteCategory) return "";
  if ((NGO_CATEGORIES as readonly string[]).includes(websiteCategory)) {
    return websiteCategory as JomBantuCategory;
  }
  return CATEGORY_MAP[websiteCategory] ?? "";
}

/** Opens Telegram and sends /start CODE automatically. */
export function telegramStartLink(code: string): string {
  return `https://t.me/${BOT_USERNAME}?start=${encodeURIComponent(code)}`;
}

export type LinkStatus = { ngo_name: string; telegram_linked: boolean };
export type LinkCode = LinkStatus & { code: string; expires_at: string };

const FRIENDLY: Record<string, string> = {
  not_signed_in: "Please sign in again, then try once more.",
  no_ngo: "Register your NGO first, then you can link Telegram.",
  bad_category: "Please choose a category.",
};

// These functions are not in the generated types file, so call rpc loosely.
const rpc = supabase.rpc.bind(supabase) as unknown as (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;

async function callLinkFunction<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  let result: Awaited<ReturnType<typeof rpc>>;
  try {
    result = await rpc(fn, args);
  } catch {
    throw new Error("We couldn't reach the server. Please check your connection.");
  }
  if (result.error) {
    console.error(fn, result.error);
    const key = Object.keys(FRIENDLY).find((k) => result.error?.message.includes(k));
    throw new Error(key ? FRIENDLY[key] : "We couldn't get a link code right now. Please try again soon.");
  }
  return result.data as T;
}

export function useTelegramLinkStatus(enabled: boolean, pollWhileUnlinked: boolean) {
  return useQuery({
    queryKey: ["telegram-link-status"],
    queryFn: () => callLinkFunction<LinkStatus>("telegram_link_status"),
    enabled,
    retry: false,
    staleTime: 10_000,
    // While a code is on screen, check every few seconds so the page notices the link.
    refetchInterval: (q) => (pollWhileUnlinked && !q.state.data?.telegram_linked ? 4_000 : false),
  });
}

export function useNewLinkCode() {
  return useMutation({
    mutationFn: (input: { category: JomBantuCategory; address: string }) =>
      callLinkFunction<LinkCode>("create_telegram_link_code", {
        _category: input.category,
        _address: input.address,
      }),
  });
}

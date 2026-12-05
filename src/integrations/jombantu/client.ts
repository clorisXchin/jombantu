// Client for the Jom Bantu BOT database (Supabase project ombphuwvniofspmtmnlj).
// This is a different database from Lovable Cloud (src/integrations/supabase).
// The URL and publishable key are public by design; Row Level Security protects the data.
// They are hard-coded on purpose: Lovable injects its own VITE_SUPABASE_* env vars,
// which point at the website database, not the bot database.
import { createClient } from "@supabase/supabase-js";

const JOMBANTU_URL = "https://ombphuwvniofspmtmnlj.supabase.co";
const JOMBANTU_PUBLISHABLE_KEY = "sb_publishable_WPV6kb4CEihYNgxf2h65cw_YB5V9neg";

export const jombantu = createClient(JOMBANTU_URL, JOMBANTU_PUBLISHABLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    storageKey: "jombantu-bot-db",
  },
});

export const NGO_CATEGORIES = [
  "Children's home",
  "Elderly home",
  "Animal shelter",
  "Food bank",
  "Environment",
  "Flood relief",
] as const;

export type JomBantuCategory = (typeof NGO_CATEGORIES)[number];

export type Ngo = {
  id: string;
  name: string;
  category: JomBantuCategory;
  address: string | null;
};

export type Listing = {
  id: string;
  ngo_id: string;
  title: string;
  task: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM:SS */
  start_time: string;
  /** HH:MM:SS */
  end_time: string;
  place: string;
  spots: number;
  age_limit: string | null;
  requirements: string | null;
  source: "web" | "telegram";
  status: "draft" | "published";
  created_at: string;
};

/** A published listing with its NGO embedded (`ngos(name, category, address)`). */
export type SlotWithNgo = Listing & {
  ngos: Pick<Ngo, "name" | "category" | "address"> | null;
};

export type NewBooking = {
  listing_id: string;
  name: string;
  email: string;
  phone: string | null;
};

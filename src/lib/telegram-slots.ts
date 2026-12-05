// Reads volunteer slots posted via the Telegram bot (@JomBantu_bot) and
// writes bookings back to the bot database. See src/integrations/jombantu/client.ts.
import { useQuery } from "@tanstack/react-query";

import {
  jombantu,
  type JomBantuCategory,
  type NewBooking,
  type SlotWithNgo,
} from "@/integrations/jombantu/client";

const SLOT_COLUMNS =
  "id,ngo_id,title,task,date,start_time,end_time,place,spots,age_limit,requirements,source,status,created_at,ngos!inner(name,category,address)";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------- Pure helpers (Malaysia time, UTC+8) ----------

/** Today's date in Malaysia (UTC+8) as YYYY-MM-DD. */
export function malaysiaToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
}

/** "2026-12-13" → "Sat, 13 Dec" */
export function formatSlotDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  const weekday = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const dayMonth = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${weekday}, ${dayMonth}`;
}

/** "14:30:00" → "2:30pm" */
export function formatSlotTime(time: string): string {
  const [hStr, mStr = "00"] = String(time ?? "").split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return time;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return mStr === "00" ? `${h12}${suffix}` : `${h12}:${mStr}${suffix}`;
}

export function formatSlotTimeRange(start: string, end: string): string {
  return `${formatSlotTime(start)} – ${formatSlotTime(end)}`;
}

/** Link that opens Google Calendar with the slot pre-filled (Malaysia time zone). */
export function googleCalendarUrl(slot: SlotWithNgo): string {
  const stamp = (date: string, time: string) =>
    `${date.replace(/-/g, "")}T${time.slice(0, 8).replace(/:/g, "").padEnd(6, "0")}`;
  const details = [
    slot.task,
    slot.ngos?.name ? `Organised by ${slot.ngos.name}` : "",
    slot.requirements ? `Bring / know: ${slot.requirements}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Volunteer: ${slot.title}`,
    dates: `${stamp(slot.date, slot.start_time)}/${stamp(slot.date, slot.end_time)}`,
    ctz: "Asia/Kuala_Lumpur",
    location: slot.place,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// ---------- Data access ----------

export async function fetchUpcomingSlots(
  category?: JomBantuCategory,
  limit?: number,
): Promise<SlotWithNgo[]> {
  let query = jombantu
    .from("listings")
    .select(SLOT_COLUMNS)
    .eq("status", "published")
    .gte("date", malaysiaToday())
    .order("date", { ascending: true })
    .order("start_time", { ascending: true });
  if (category) query = query.eq("ngos.category", category);
  if (limit) query = query.limit(limit);

  const { data, error } = await query;
  if (error) {
    console.error("fetchUpcomingSlots", error);
    throw new Error("We couldn't load volunteer slots right now. Please try again soon.");
  }
  return (data ?? []) as unknown as SlotWithNgo[];
}

/** Returns null when the slot doesn't exist, isn't published, or the id is malformed. */
export async function fetchSlot(id: string): Promise<SlotWithNgo | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await jombantu
    .from("listings")
    .select(SLOT_COLUMNS)
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  if (error) {
    console.error("fetchSlot", error);
    throw new Error("We couldn't load this slot right now. Please try again soon.");
  }
  return (data as unknown as SlotWithNgo | null) ?? null;
}

/** spots − booked_count. Never negative. */
export async function spotsLeft(id: string, spots?: number): Promise<number> {
  let total = spots;
  if (total === undefined) {
    const slot = await fetchSlot(id);
    if (!slot) return 0;
    total = slot.spots;
  }
  const { data, error } = await jombantu.rpc("booked_count", { _listing: id });
  if (error) {
    console.error("booked_count", error);
    throw new Error("We couldn't check how many spots are left.");
  }
  return Math.max(0, total - Number(data ?? 0));
}

export type BookResult = { ok: true } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function bookSlot(input: NewBooking): Promise<BookResult> {
  const name = input.name.trim();
  const email = input.email.trim();
  const phone = input.phone?.trim() || null;

  if (!name) return { ok: false, error: "Please enter your name." };
  if (name.length > 100) return { ok: false, error: "Please keep your name under 100 characters." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid email address." };
  if (phone && !/^[+\d][\d\s-]{5,19}$/.test(phone)) {
    return { ok: false, error: "Please enter a valid phone number, or leave it empty." };
  }

  try {
    const slot = await fetchSlot(input.listing_id);
    if (!slot) return { ok: false, error: "This slot is no longer available." };
    if (slot.date < malaysiaToday()) return { ok: false, error: "This slot has already passed." };
    const left = await spotsLeft(slot.id, slot.spots);
    if (left <= 0) return { ok: false, error: "Sorry, this slot is already full." };

    // No .select() here: anonymous users may insert bookings but not read them back.
    const { error } = await jombantu
      .from("bookings")
      .insert({ listing_id: slot.id, name, email, phone });
    if (error) {
      console.error("bookSlot", error);
      return { ok: false, error: "We couldn't save your booking. Please try again." };
    }
    return { ok: true };
  } catch (err) {
    console.error("bookSlot", err);
    return { ok: false, error: "We couldn't save your booking. Please check your connection and try again." };
  }
}

// ---------- React Query hooks ----------

export const slotKeys = {
  all: ["telegram-slots"] as const,
  list: (category?: JomBantuCategory, limit?: number) =>
    ["telegram-slots", "list", category ?? "All", limit ?? "all"] as const,
  detail: (id: string) => ["telegram-slots", "detail", id] as const,
  spotsLeft: (id: string) => ["telegram-slots", "spots-left", id] as const,
};

export function useUpcomingSlots(category?: JomBantuCategory, limit?: number) {
  return useQuery({
    queryKey: slotKeys.list(category, limit),
    queryFn: () => fetchUpcomingSlots(category, limit),
    staleTime: 30_000,
  });
}

export function useSlot(id: string) {
  return useQuery({
    queryKey: slotKeys.detail(id),
    queryFn: () => fetchSlot(id),
    staleTime: 30_000,
  });
}

export function useSpotsLeft(id: string, spots: number) {
  return useQuery({
    queryKey: slotKeys.spotsLeft(id),
    queryFn: () => spotsLeft(id, spots),
    staleTime: 15_000,
  });
}

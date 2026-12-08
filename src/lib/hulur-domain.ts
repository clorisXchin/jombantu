export type VolunteerBadgeTier = "Starter" | "Silver" | "Gold" | "Diamond";

export interface BadgeProgress {
  tier: VolunteerBadgeTier;
  nextTier: VolunteerBadgeTier | null;
  nextThreshold: number | null;
  hoursRemaining: number;
  progressPercent: number;
}

export function getVolunteerBadgeProgress(verifiedHours: number): BadgeProgress {
  const safeHours = Number.isFinite(verifiedHours) && verifiedHours > 0 ? verifiedHours : 0;
  if (safeHours >= 50) {
    return {
      tier: "Diamond",
      nextTier: null,
      nextThreshold: null,
      hoursRemaining: 0,
      progressPercent: 100,
    };
  }
  if (safeHours >= 25) {
    return {
      tier: "Gold",
      nextTier: "Diamond",
      nextThreshold: 50,
      hoursRemaining: Math.max(0, Number((50 - safeHours).toFixed(1))),
      progressPercent: Math.round(((safeHours - 25) / 25) * 100),
    };
  }
  if (safeHours >= 10) {
    return {
      tier: "Silver",
      nextTier: "Gold",
      nextThreshold: 25,
      hoursRemaining: Math.max(0, Number((25 - safeHours).toFixed(1))),
      progressPercent: Math.round(((safeHours - 10) / 15) * 100),
    };
  }
  return {
    tier: "Starter",
    nextTier: "Silver",
    nextThreshold: 10,
    hoursRemaining: Math.max(0, Number((10 - safeHours).toFixed(1))),
    progressPercent: Math.round((safeHours / 10) * 100),
  };
}

export function getWishlistRemaining(needed: number, pledged: number): number {
  return Math.max(0, needed - pledged);
}

export function getFulfillmentRate(needed: number, received: number): number {
  if (needed <= 0) return 0;
  return Math.min(100, Math.round((received / needed) * 100));
}

export function parseSlotDurationHours(timeSlot: string): number {
  const match = timeSlot.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!match) return 2;
  const startH = Number(match[1]);
  const startM = Number(match[2]);
  const endH = Number(match[3]);
  const endM = Number(match[4]);
  const diffMins = endH * 60 + endM - (startH * 60 + startM);
  if (diffMins <= 0) return 2;
  return Number((diffMins / 60).toFixed(2));
}

export function slugifyNgoName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function buildShiftIcs(params: {
  title: string;
  ngoName: string;
  location: string;
  shiftDate: string;
  timeSlot: string;
}): string {
  const cleanDate = params.shiftDate.replace(/-/g, "");
  const match = params.timeSlot.match(/(\d{2}):(\d{2})\s*[–-]\s*(\d{2}):(\d{2})/);
  const startTime = match ? `${match[1]}${match[2]}00` : "090000";
  const endTime = match ? `${match[3]}${match[4]}00` : "110000";
  const uid = `jombantu-${cleanDate}-${startTime}@jombantu.my`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jom Bantu Subang Jaya//Volunteer Shift//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTART:${cleanDate}T${startTime}`,
    `DTEND:${cleanDate}T${endTime}`,
    `SUMMARY:${params.title} — ${params.ngoName}`,
    `LOCATION:${params.location}`,
    "DESCRIPTION:Booked via Jom Bantu. Scan the coordinator QR code at arrival to log verified hours.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildDonationsCsv(
  rows: Array<{
    item_name: string;
    category: string;
    donor_name: string;
    quantity_pledged: number;
    quantity_received: number;
    unit: string;
    status: string;
    pledge_code: string;
    received_at: string | null;
  }>,
): string {
  const header = [
    "Item",
    "Category",
    "Donor",
    "Pledged",
    "Received",
    "Unit",
    "Status",
    "Code",
    "Received At",
  ].join(",");
  const body = rows.map((r) =>
    [
      r.item_name,
      r.category,
      r.donor_name,
      r.quantity_pledged,
      r.quantity_received,
      r.unit,
      r.status,
      r.pledge_code,
      r.received_at ?? "",
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  return [header, ...body].join("\n");
}

export function isSafeRelativeRedirect(path: string | undefined): path is string {
  if (!path) return false;
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("://");
}
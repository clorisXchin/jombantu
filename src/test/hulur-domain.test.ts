import { describe, expect, it } from "vitest";

import { SUBANG_NGOS } from "@/data/subang-ngos";
import {
  buildDonationsCsv,
  buildShiftIcs,
  getFulfillmentRate,
  getVolunteerBadgeProgress,
  getWishlistRemaining,
  isSafeRelativeRedirect,
  parseSlotDurationHours,
} from "@/lib/hulur-domain";

describe("Subang Jaya 20 NGOs catalog", () => {
  it("contains exactly 20 unique Subang Jaya NGOs with photos, categories, and coordinates", () => {
    expect(SUBANG_NGOS).toHaveLength(20);
    const slugs = new Set(SUBANG_NGOS.map((n) => n.slug));
    expect(slugs.size).toBe(20);
    for (const ngo of SUBANG_NGOS) {
      expect(ngo.image.length).toBeGreaterThan(0);
      expect(ngo.category.length).toBeGreaterThan(0);
      expect(ngo.lat).toBeGreaterThan(2.98);
      expect(ngo.lat).toBeLessThan(3.1);
      expect(ngo.lng).toBeGreaterThan(101.55);
      expect(ngo.lng).toBeLessThan(101.63);
      expect(ngo.availableSlots.length).toBeGreaterThan(0);
    }
  });
});

describe("Jom Bantu volunteer & wishlist rules", () => {
  it("maps verified hours to Silver (10h), Gold (25h), and Diamond (50h) tiers", () => {
    expect(getVolunteerBadgeProgress(0).tier).toBe("Starter");
    expect(getVolunteerBadgeProgress(10).tier).toBe("Silver");
    expect(getVolunteerBadgeProgress(25).tier).toBe("Gold");
    expect(getVolunteerBadgeProgress(50).tier).toBe("Diamond");
  });

  it("calculates remaining wishlist items and fulfillment rate safely", () => {
    expect(getWishlistRemaining(40, 10)).toBe(30);
    expect(getWishlistRemaining(10, 15)).toBe(0);
    expect(getFulfillmentRate(40, 20)).toBe(50);
    expect(getFulfillmentRate(0, 5)).toBe(0);
  });

  it("parses short volunteer slot durations accurately", () => {
    expect(parseSlotDurationHours("09:00 – 11:00")).toBe(2);
    expect(parseSlotDurationHours("08:30 – 10:00")).toBe(1.5);
  });

  it("builds valid .ics calendar entries and escapes CSV fields", () => {
    const ics = buildShiftIcs({
      title: "Reading Buddy",
      ngoName: "Rumah Seri Kasih Subang",
      location: "SS14, Subang Jaya",
      shiftDate: "2026-12-06",
      timeSlot: "09:00 – 11:00",
    });
    expect(ics).toContain("DTSTART:20261206T090000");
    expect(ics).toContain("DTEND:20261206T110000");

    const csv = buildDonationsCsv([
      {
        item_name: "Diapers, Size L",
        category: "Medical",
        donor_name: "Aiman",
        quantity_pledged: 10,
        quantity_received: 10,
        unit: "packs",
        status: "received",
        pledge_code: "HUL-123456",
        received_at: "2026-11-28T10:00:00Z",
      },
    ]);
    expect(csv).toContain('"Diapers, Size L"');
  });

  it("blocks open-redirect URLs while permitting safe internal paths", () => {
    expect(isSafeRelativeRedirect("/ngos/subang-paws-haven/book")).toBe(true);
    expect(isSafeRelativeRedirect("https://evil.example")).toBe(false);
    expect(isSafeRelativeRedirect("//evil.example")).toBe(false);
  });
});
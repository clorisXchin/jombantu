import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { generateMessage, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { slugifyNgoName } from "@/lib/hulur-domain";

function createServerPublicSupabase() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Lovable Cloud environment is not configured.");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const getPublicWishlistByNgo = createServerFn({ method: "GET" })
  .inputValidator((data: { ngoSlug: string }) =>
    z.object({ ngoSlug: z.string().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    const supabasePublic = createServerPublicSupabase();
    const { data: items, error } = await supabasePublic
      .from("ngo_wishlist_items")
      .select(
        "id, ngo_slug, item_name, category, size_or_spec, condition, unit, quantity_needed, quantity_pledged, quantity_received, dropoff_hours, is_urgent, created_at",
      )
      .eq("ngo_slug", data.ngoSlug)
      .order("is_urgent", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) {
      throw new Error(`Could not load live wishlist: ${error.message}`);
    }
    return items ?? [];
  });

const ngoRegistrationSchema = z.object({
  ngoName: z.string().trim().min(3, "NGO name must be at least 3 characters").max(120),
  category: z.string().trim().min(2).max(60),
  clbgRegistrationId: z
    .string()
    .trim()
    .min(5, "Valid CLBG / ROS registration ID is required")
    .max(80),
  picName: z.string().trim().min(2, "Owner / Person-in-Charge name is required").max(100),
  phone: z.string().trim().min(8, "Valid phone number is required").max(30),
  email: z.string().trim().email("Valid official email is required"),
  description: z.string().trim().min(15, "Provide a brief NGO description (15+ chars)").max(1000),
  officialUrl: z
    .string()
    .trim()
    .url("Provide a valid official website or social link (https://...)")
    .refine((val) => val.startsWith("https://") || val.startsWith("http://"), {
      message: "URL must start with https:// or http://",
    }),
  existingNgoSlug: z.string().trim().max(120).optional(),
});

export const registerNgoPortalAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: z.input<typeof ngoRegistrationSchema>) =>
    ngoRegistrationSchema.parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const baseSlug = data.existingNgoSlug?.length
      ? data.existingNgoSlug
      : `${slugifyNgoName(data.ngoName)}-${context.userId.slice(0, 6)}`;

    const { data: existingOrg } = await supabaseAdmin
      .from("ngo_organizations")
      .select("id, ngo_slug, ngo_name")
      .eq("owner_user_id", context.userId)
      .maybeSingle();

    const targetSlug = existingOrg?.ngo_slug ?? baseSlug;

    const { data: org, error: orgError } = await supabaseAdmin
      .from("ngo_organizations")
      .upsert(
        {
          owner_user_id: context.userId,
          ngo_slug: targetSlug,
          ngo_name: data.ngoName,
          category: data.category,
          clbg_registration_id: data.clbgRegistrationId,
          pic_name: data.picName,
          phone: data.phone,
          email: data.email,
          description: data.description,
          official_url: data.officialUrl,
          verification_status: "registered",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "owner_user_id" },
      )
      .select("*")
      .single();

    if (orgError) {
      throw new Error(`Could not complete NGO registration: ${orgError.message}`);
    }

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert(
        {
          user_id: context.userId,
          role: "ngo",
          ngo_slug: org.ngo_slug,
        },
        { onConflict: "user_id,role" },
      );

    if (roleError) {
      throw new Error(`NGO registered, but role activation failed: ${roleError.message}`);
    }

    return { organization: org };
  });

const parsedItemSchema = z.object({
  item_name: z.string().min(1),
  category: z.string().min(1),
  size_or_spec: z.string(),
  condition: z.enum(["New only", "New or gently used"]),
  unit: z.string().min(1),
  quantity_needed: z.number().int().positive().max(10000),
  is_urgent: z.boolean(),
});

export type ParsedWishlistItem = z.infer<typeof parsedItemSchema>;

function extractClaudeText(
  content: ReadonlyArray<{ type: string; text?: string }>,
): string {
  return content
    .filter((block): block is { type: "text"; text: string } => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

export const parseWhatsAppNeedsWithClaude = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { rawMessage: string; ngoName: string }) =>
    z
      .object({
        rawMessage: z.string().trim().min(5, "Paste a needs message first").max(3000),
        ngoName: z.string().trim().min(2).max(120),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: isNgo } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "ngo",
    });
    if (!isNgo) {
      throw new Error("NGO coordinator access is required to use the AI Needs Parser.");
    }

    try {
      const response = await generateMessage({
        model: "anthropic/claude-sonnet-5-5",
        max_tokens: 1200,
        system:
          "You are an operations assistant for Malaysian NGOs on Hulur. Parse informal Bahasa Melayu, English, or Manglish WhatsApp item-need messages into a clean JSON array of structured wishlist items. Return ONLY valid JSON with shape {\"items\": [{\"item_name\": string, \"category\": \"Food\" | \"Nutrition\" | \"Hygiene\" | \"Medical\" | \"Education\" | \"Pet Food\" | \"Disaster Relief\" | \"Essentials\", \"size_or_spec\": string, \"condition\": \"New only\" | \"New or gently used\", \"unit\": string, \"quantity_needed\": integer, \"is_urgent\": boolean}]}. Default hygiene, food, medical, diapers, and underwear to \"New only\". Never wrap in markdown fences.",
        messages: [
          {
            role: "user",
            content: `NGO: ${data.ngoName}\nWhatsApp message:\n${data.rawMessage}`,
          },
        ],
      });

      const rawText = extractClaudeText(response.content);
      const jsonStart = rawText.indexOf("{");
      const jsonEnd = rawText.lastIndexOf("}");
      if (jsonStart === -1 || jsonEnd === -1) {
        throw new Error("Claude returned an unexpected format. Please try again.");
      }
      const parsed = JSON.parse(rawText.slice(jsonStart, jsonEnd + 1)) as unknown;
      const validated = z.object({ items: z.array(parsedItemSchema).min(1).max(20) }).parse(parsed);
      return { items: validated.items, model: "Claude Sonnet 5.5" };
    } catch (err) {
      if (err instanceof GatewayError) {
        console.error("[Claude Needs Parser] GatewayError:", err.code, err.httpStatus, err.message);
        throw new Error(`AI service error (${err.code}): ${err.message}`);
      }
      throw err;
    }
  });

export const draftImpactReportWithClaude = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      ngoName: string;
      clbgId: string;
      totalReceivedUnits: number;
      totalPledgedUnits: number;
      totalVolunteerHours: number;
      confirmedShifts: number;
      repeatRatePct: number;
      topItems: Array<{ item_name: string; received: number; needed: number; unit: string }>;
    }) =>
      z
        .object({
          ngoName: z.string().min(2).max(120),
          clbgId: z.string().max(80),
          totalReceivedUnits: z.number().min(0),
          totalPledgedUnits: z.number().min(0),
          totalVolunteerHours: z.number().min(0),
          confirmedShifts: z.number().min(0),
          repeatRatePct: z.number().min(0).max(100),
          topItems: z
            .array(
              z.object({
                item_name: z.string(),
                received: z.number(),
                needed: z.number(),
                unit: z.string(),
              }),
            )
            .max(20),
        })
        .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: isNgo } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "ngo",
    });
    if (!isNgo) {
      throw new Error("NGO coordinator access is required to draft impact reports.");
    }

    try {
      const response = await generateMessage({
        model: "anthropic/claude-sonnet-5-5",
        max_tokens: 1400,
        system:
          "You write concise, audit-ready monthly impact reports for Malaysian NGOs (suitable for ROS compliance, donors, and CSR partners). Write clearly in two short sections: (1) English Executive Summary and (2) Ringkasan Eksekutif (Bahasa Melayu). Only use the exact numbers provided—never invent metrics. Keep formatting clean plain markdown.",
        messages: [
          {
            role: "user",
            content: JSON.stringify(data, null, 2),
          },
        ],
      });

      const reportMarkdown = extractClaudeText(response.content);
      return { reportMarkdown, model: "Claude Sonnet 5.5" };
    } catch (err) {
      if (err instanceof GatewayError) {
        console.error("[Claude Impact Report] GatewayError:", err.code, err.httpStatus, err.message);
        throw new Error(`AI service error (${err.code}): ${err.message}`);
      }
      throw err;
    }
  });
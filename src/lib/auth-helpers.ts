import { supabase } from "@/integrations/supabase/client";
import { slugifyNgoName } from "@/lib/hulur-domain";

export type NgoRegistration = {
  ngoName: string;
  category: string;
  clbgRegistrationId: string;
  picName: string;
  phone: string;
  email: string;
  description: string;
  officialUrl: string;
  existingNgoSlug?: string;
};

/**
 * Saves the signed-in user's NGO and gives them the NGO role.
 * Uses the database function register_ngo_organization (docs/bot-db/website-tables-part3.sql),
 * so no secret admin key is needed on the server.
 */
export async function registerNgo(input: NgoRegistration) {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) throw new Error("Please sign in first.");

  const slug = input.existingNgoSlug || `${slugifyNgoName(input.ngoName) || "ngo"}-${uid.slice(0, 6)}`;
  // Not in the generated types file, so call rpc loosely.
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ error: { message: string } | null }>;
  const { error } = await rpc("register_ngo_organization", {
    _ngo_slug: slug,
    _ngo_name: input.ngoName,
    _category: input.category,
    _clbg_registration_id: input.clbgRegistrationId,
    _pic_name: input.picName,
    _phone: input.phone,
    _email: input.email,
    _description: input.description,
    _official_url: input.officialUrl,
  });
  if (error) {
    console.error("register_ngo_organization", error);
    throw new Error(
      error.message.includes("ngo_slug")
        ? "Another account already registered this NGO. Pick \"Register a new NGO\" instead."
        : "We couldn't save your NGO. Please try again.",
    );
  }
}

/** "signed-in" once the account is usable, "check-email" while it still needs the emailed link. */
export type SignUpOutcome = "signed-in" | "check-email";

/**
 * Works out whether a just-created account can be used straight away.
 *
 * With "Confirm email" ON (the Lovable Cloud default) sign-up returns no session and
 * signing in fails until the emailed link is clicked, so we report "check-email" and
 * the page shows a "check your inbox" state instead of an error.
 * With "Confirm email" OFF the account already has a session and we report "signed-in".
 */
export async function completeSignUp(
  email: string,
  password: string,
  hasSession: boolean,
): Promise<SignUpOutcome> {
  if (hasSession) return "signed-in";

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return "signed-in";

  if (/confirm|verif/i.test(error.message)) return "check-email";

  throw new Error("Account created, but we couldn't sign you in. Please sign in with your email and password.");
}

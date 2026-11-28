import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export interface AuthIdentity {
  user: User | null;
  profile: Tables<"profiles"> | null;
  roles: Array<Tables<"user_roles">>;
  ngoOrganization: Tables<"ngo_organizations"> | null;
  isNgo: boolean;
  ngoSlug: string | null;
}

export const AUTH_QUERY_KEY = ["auth-identity"] as const;

async function fetchAuthIdentity(): Promise<AuthIdentity> {
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user ?? null;
  if (!user) {
    return {
      user: null,
      profile: null,
      roles: [],
      ngoOrganization: null,
      isNgo: false,
      ngoSlug: null,
    };
  }

  const [profileRes, rolesRes, orgRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("*").eq("user_id", user.id),
    supabase.from("ngo_organizations").select("*").eq("owner_user_id", user.id).maybeSingle(),
  ]);

  const roles = rolesRes.data ?? [];
  const ngoRole = roles.find((r) => r.role === "ngo" || r.role === "admin");
  const ngoOrganization = orgRes.data ?? null;

  return {
    user,
    profile: profileRes.data ?? null,
    roles,
    ngoOrganization,
    isNgo: Boolean(ngoRole || ngoOrganization),
    ngoSlug: ngoOrganization?.ngo_slug ?? ngoRole?.ngo_slug ?? null,
  };
}

export function useAuth() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchAuthIdentity,
    staleTime: 30_000,
  });

  const signOut = async () => {
    await supabase.auth.signOut();
    queryClient.setQueryData<AuthIdentity>(AUTH_QUERY_KEY, {
      user: null,
      profile: null,
      roles: [],
      ngoOrganization: null,
      isNgo: false,
      ngoSlug: null,
    });
    await queryClient.invalidateQueries();
  };

  return {
    ...query,
    identity: query.data ?? {
      user: null,
      profile: null,
      roles: [],
      ngoOrganization: null,
      isNgo: false,
      ngoSlug: null,
    },
    signOut,
  };
}
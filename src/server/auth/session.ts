import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";

import { createSupabaseClient } from "./supabase";

export interface CurrentUser {
  id: string;
  email: string | null;
  /** From Google, when the user logged in with it. */
  name: string | null;
}

/**
 * Every page and server action that touches user data calls this. proxy.ts
 * redirects early for convenience; this is the real check.
 */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.auth.getClaims(); // verifies the signature

  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const name = metadata.full_name ?? metadata.name;
  return {
    id: claims.sub,
    email: claims.email ?? null,
    name: typeof name === "string" && name.trim() ? name.trim() : null,
  };
});

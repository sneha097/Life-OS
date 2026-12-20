import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { HANDOFF_HEADER, readHandoff, userFromClaims } from "./handoff";
import { createSupabaseClient } from "./supabase";

export type { HandedUser as CurrentUser } from "./handoff";

/**
 * Every page and server action that touches user data calls this. proxy.ts
 * already checked the login and signed the result, so usually that's all we
 * read. If it's missing, we check with Supabase ourselves.
 */
export const requireUser = cache(async () => {
  const handed = await readHandoff((await headers()).get(HANDOFF_HEADER));
  if (handed) return handed;

  const supabase = await createSupabaseClient();
  const { data } = await supabase.auth.getClaims(); // verifies the signature
  const user = data?.claims ? userFromClaims(data.claims) : null;
  if (!user) redirect("/login");
  return user;
});

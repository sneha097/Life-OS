"use server";

import { redirect } from "next/navigation";

import { createSupabaseClient } from "@/server/auth/supabase";
import { getDb } from "@/server/db/client";
import { demoAccount, readyDemo } from "@/server/demo/demo";

/** Logs the visitor into the shared demo account. */
export async function startDemo(): Promise<string | null> {
  const account = demoAccount();
  if (!account) return "The demo isn't set up here.";
  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword(account);
  if (error || !data.user)
    return "The demo didn't open. Try again in a moment.";
  await readyDemo(getDb(), data.user.id, new Date());
  redirect("/home");
}

/** From the demo strip: leave the demo and make a real account. */
export async function leaveDemo(): Promise<void> {
  const supabase = await createSupabaseClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?mode=signup");
}

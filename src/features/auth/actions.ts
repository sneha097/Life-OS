"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { createSupabaseClient } from "@/server/auth/supabase";

const credentialsSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for the password."),
});

export interface AuthState {
  email: string;
  error?: string;
  notice?: string;
}

export async function authenticate(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = credentialsSchema.safeParse({
    email,
    password: formData.get("password"),
  });
  if (!parsed.success) return { email, error: parsed.error.issues[0].message };

  return formData.get("mode") === "signup"
    ? signUp(parsed.data)
    : logIn(parsed.data);
}

export async function logOut(): Promise<void> {
  const supabase = await createSupabaseClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

type Credentials = z.infer<typeof credentialsSchema>;

async function logIn(credentials: Credentials): Promise<AuthState> {
  const supabase = await createSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) {
    return { email: credentials.email, error: describeError(error) };
  }
  redirect("/inbox");
}

async function signUp(credentials: Credentials): Promise<AuthState> {
  const supabase = await createSupabaseClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    ...credentials,
    options: { emailRedirectTo: `${siteUrl}/auth/callback` },
  });

  if (error) {
    return { email: credentials.email, error: describeError(error) };
  }
  if (data.session) redirect("/inbox"); // email confirmation is turned off
  return {
    email: credentials.email,
    notice: `Check ${credentials.email} for a link to confirm your account.`,
  };
}

function describeError({ code }: { code?: string }): string {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match. Check both, or create an account.";
    case "email_not_confirmed":
      return "Open the confirmation link in your email first, then log in.";
    case "user_already_exists":
      return "You already have an account with this email. Log in instead.";
    case "weak_password":
      return "That password is too easy to guess. Use a longer one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes, then try again.";
    default:
      return "We couldn't reach the login service. Try again in a moment.";
  }
}

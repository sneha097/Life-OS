"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_BLOCKED, isDemo } from "@/features/demo/guard";

import { requireUser } from "@/server/auth/session";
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

export async function logInWithGoogle(): Promise<void> {
  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl()}/auth/callback` },
  });
  redirect(error ? "/login?error=google" : data.url);
}

const googleTokenSchema = z.object({
  credential: z.string().min(20).max(8000),
  nonce: z.string().min(16).max(200),
});

/** Google's button gives us a signed login. Supabase checks it before trusting it. */
export async function logInWithGoogleToken(
  credential: string,
  nonce: string,
): Promise<{ error: string }> {
  const parsed = googleTokenSchema.safeParse({ credential, nonce });
  if (!parsed.success) return { error: GOOGLE_FAILED };

  const supabase = await createSupabaseClient();
  const { error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: parsed.data.credential,
    nonce: parsed.data.nonce,
  });
  if (error) return { error: GOOGLE_FAILED };
  redirect("/home");
}

const GOOGLE_FAILED =
  "Google login didn't finish. Try again, or use your email.";

/** Says the same thing either way, so nobody can test who has an account. */
export async function sendResetLink(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = z.email().safeParse(String(formData.get("email")).trim());
  if (!email.success) {
    return { email: "", error: "Enter a valid email address." };
  }
  const supabase = await createSupabaseClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${siteUrl()}/auth/recover`,
  });
  return error
    ? { email: email.data, error: describeError(error) }
    : {
        email: email.data,
        notice: `If ${email.data} has an account, a link is on its way.`,
      };
}

export async function setNewPassword(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const user = await requireUser();
  const email = user.email ?? "";
  if (await isDemo()) return { email, error: DEMO_BLOCKED };
  const password = credentialsSchema.shape.password.safeParse(
    formData.get("password"),
  );
  if (!password.success) {
    return { email, error: password.error.issues[0].message };
  }
  const supabase = await createSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { email, error: describeError(error) };
  redirect("/home");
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
  redirect("/home");
}

async function signUp(credentials: Credentials): Promise<AuthState> {
  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    ...credentials,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });

  if (error) {
    return { email: credentials.email, error: describeError(error) };
  }
  if (data.session) redirect("/home"); // email confirmation is turned off
  return {
    email: credentials.email,
    notice: `Check ${credentials.email} for a link to confirm your account.`,
  };
}

const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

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
    case "same_password":
      return "That's already your password. Choose a new one.";
    case "reauthentication_needed":
      return "For your safety, use “Forgot password” to change it.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes, then try again.";
    default:
      return "We couldn't reach the login service. Try again in a moment.";
  }
}

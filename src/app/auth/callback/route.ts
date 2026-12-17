import { type NextRequest, NextResponse } from "next/server";

import { createSupabaseClient } from "@/server/auth/supabase";

/** Google login and the link in the sign-up email both end here. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/home", request.url));
  }
  // Closing Google's window comes back as "access_denied" with no error code.
  // An old email link has one, such as "otp_expired".
  const { searchParams } = request.nextUrl;
  const isGoogle = searchParams.has("error") && !searchParams.has("error_code");
  const reason = isGoogle ? "google" : "link";
  return NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
}

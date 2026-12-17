import { type NextRequest, NextResponse } from "next/server";

import { createSupabaseClient } from "@/server/auth/supabase";

/** The link in the sign-up email lands here and is exchanged for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/inbox", request.url));
  }
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}

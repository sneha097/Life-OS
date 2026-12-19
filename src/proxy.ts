import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { supabaseConfig } from "@/server/auth/config";

/** The /api routes check a signature or a secret instead of a login. */
const PUBLIC_PATHS = [
  "/",
  "/login",
  "/auth/callback",
  "/auth/recover",
  "/forgot-password",
  "/privacy",
  "/terms",
  "/share",
  "/api/reminders",
  "/api/cron/reminders",
];

/** Keeps the session fresh and sends logged-out visitors to the login page. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = supabaseConfig();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Stops a CDN from caching one person's session for someone else.
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, value);
        }
      },
    },
  });

  // Keep this directly after createServerClient: it refreshes the session.
  const { data } = await supabase.auth.getClaims();

  const path = request.nextUrl.pathname;
  if (!data?.claims && !PUBLIC_PATHS.includes(path)) {
    return redirectKeepingCookies("/login", request, response);
  }
  if (data?.claims && (path === "/login" || path === "/")) {
    return redirectKeepingCookies("/home", request, response);
  }
  return response;
}

function redirectKeepingCookies(
  path: string,
  request: NextRequest,
  from: NextResponse,
) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { supabaseConfig } from "@/server/auth/config";
import {
  HANDOFF_HEADER,
  signHandoff,
  userFromClaims,
} from "@/server/auth/handoff";
import { contentSecurityPolicy, newNonce } from "@/server/security/headers";

/** The /api routes check a signature or a secret instead of a login. */
const PUBLIC_PATHS = [
  "/",
  "/login",
  "/auth/callback",
  "/auth/recover",
  "/auth/locker",
  "/forgot-password",
  "/privacy",
  "/terms",
  "/share",
  "/api/reminders",
  "/api/cron/reminders",
];

/**
 * Every page gets a fresh security policy. Next.js reads the nonce from the
 * request and puts it on its own scripts. Our root layout does the same.
 */
export async function proxy(request: NextRequest) {
  const nonce = newNonce();
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
  );
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", policy);

  const response = await checkLogin(request);
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

/** Keeps the session fresh and sends logged-out visitors to the login page. */
async function checkLogin(request: NextRequest) {
  // Only this file may say who is logged in. Never trust the browser's copy.
  request.headers.delete(HANDOFF_HEADER);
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

  // Pass the checked login on, so the page doesn't ask Supabase again.
  const user = data?.claims ? userFromClaims(data.claims) : null;
  const handoff = user ? await signHandoff(user) : null;
  if (!handoff) return response;
  request.headers.set(HANDOFF_HEADER, handoff);
  return withRequest(request, response);
}

/** A fresh "carry on" response that sends the changed request headers along. */
function withRequest(request: NextRequest, from: NextResponse) {
  const next = NextResponse.next({ request });
  for (const cookie of from.cookies.getAll()) next.cookies.set(cookie);
  const cacheControl = from.headers.get("Cache-Control");
  if (cacheControl) next.headers.set("Cache-Control", cacheControl);
  return next;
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
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|offline.html|robots.txt|sitemap.xml|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)",
  ],
};

/**
 * The browser's rule book for every page. The locker opens in the browser, so
 * a script injected into a page could read secrets. This policy only runs
 * scripts that carry this request's random nonce, or that one of those loads.
 *
 * Used by proxy.ts, so plain Web APIs only.
 */

/** Google's sign-in button: its script, its frame and its styles. */
const GOOGLE = "https://accounts.google.com/gsi/";

export function newNonce(): string {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))),
  );
}

export function contentSecurityPolicy(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    // 'strict-dynamic' lets our own scripts load Google's sign-in script.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // React sets some styles inline, such as the almirah's door angles.
    `style-src 'self' 'unsafe-inline' ${GOOGLE}style`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${GOOGLE}`,
    `frame-src ${GOOGLE}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** The same on every response, pages or not. */
export const STATIC_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The camera and microphone are for photos and voice notes, on our pages only.
  {
    key: "Permissions-Policy",
    value:
      "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()",
  },
  // Browsers that ever visited keep using HTTPS for two years.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Sign-in popups from Google need a way back to this window.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

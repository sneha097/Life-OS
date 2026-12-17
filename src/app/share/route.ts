import { NextResponse } from "next/server";

/**
 * Shared things are normally picked up on the device by public/sw.js and never
 * get here. If they do, what was shared is ignored, not read or stored.
 */
export function POST(request: Request) {
  return NextResponse.redirect(new URL("/home", request.url), 303);
}

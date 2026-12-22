import "server-only";

import { requireUser } from "@/server/auth/session";
import { isDemoUser } from "@/server/demo/demo";

export const DEMO_BLOCKED =
  "That's turned off in the demo, so it stays the same for everyone. Make your own account to try it.";

/** True for the shared demo account, where account-wide changes are off. */
export async function isDemo(): Promise<boolean> {
  return isDemoUser((await requireUser()).email);
}

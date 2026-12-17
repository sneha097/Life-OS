import "server-only";
import { sendNotification, WebPushError } from "web-push";

import { serverEnv } from "@/server/env";

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface Notification {
  title: string;
  body: string;
  /** Two notifications with the same tag show as one. */
  tag: string;
  url: string;
}

/** "gone" means the person removed the app or turned notifications off. */
export type SendPush = (
  target: PushTarget,
  notification: Notification,
) => Promise<"sent" | "gone">;

const ONE_DAY_SECONDS = 86_400;

/** Returns null when the VAPID keys aren't set up. */
export function getPushSender(): SendPush | null {
  const env = serverEnv();
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;

  // Push services want a way to contact the sender. It must be https.
  const subject = env.NEXT_PUBLIC_SITE_URL.replace(/^http:/, "https:");

  return async ({ endpoint, p256dh, auth }, notification) => {
    try {
      await sendNotification(
        { endpoint, keys: { p256dh, auth } },
        JSON.stringify(notification),
        {
          vapidDetails: { subject, publicKey, privateKey },
          TTL: ONE_DAY_SECONDS,
          urgency: "high",
          timeout: 10_000,
        },
      );
      return "sent";
    } catch (error) {
      const isGone =
        error instanceof WebPushError && [404, 410].includes(error.statusCode);
      if (isGone) return "gone";
      throw error;
    }
  };
}

/**
 * The browser tells us where to send notifications, so the address can't be
 * trusted. Only real push services are allowed, or someone could make our
 * server send requests to any address they like.
 */
export function isPushService(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  const isKnown =
    hostname === "fcm.googleapis.com" ||
    [
      ".push.services.mozilla.com",
      ".notify.windows.com",
      ".push.apple.com",
    ].some((suffix) => hostname.endsWith(suffix));
  return protocol === "https:" && port === "" && isKnown;
}

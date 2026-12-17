"use client";

import { useTransition } from "react";

import { Button } from "@/components/button";
import { logOut } from "@/features/auth/actions";
import { useVault } from "@/features/vault/vault-provider";
import { turnOffNotifications } from "./actions";
import { currentSubscription } from "./notifications";

/** Logging out also stops this device from showing your reminders. */
export function LogOutButton() {
  const { lock } = useVault();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          lock();
          const subscription = await currentSubscription().catch(() => null);
          if (subscription) {
            await turnOffNotifications(subscription.endpoint).catch(() => {});
            await subscription.unsubscribe().catch(() => {});
          }
          await logOut();
        })
      }
    >
      Log out
    </Button>
  );
}

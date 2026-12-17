"use client";

import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { useIsBrowser } from "@/features/app/install-card";
import { turnOffNotifications, turnOnNotifications } from "./actions";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

/** Turns reminders on or off for this phone or browser only. */
export function Notifications() {
  const isBrowser = useIsBrowser();
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    void currentSubscription().then(setSubscription);
  }, []);

  if (!isBrowser) return null;
  if (!PUBLIC_KEY) {
    return <p>Notifications aren&apos;t set up on this site yet.</p>;
  }
  if (!("PushManager" in window)) {
    return (
      <p>
        This browser can&apos;t show notifications. On an iPhone, add LIFE OS to
        your Home Screen first.
      </p>
    );
  }

  function turnOn() {
    setError(null);
    startTransition(async () => {
      if ((await Notification.requestPermission()) !== "granted") {
        return setError(
          "Notifications are blocked. Allow them for LIFE OS in your browser or phone settings, then try again.",
        );
      }
      try {
        const worker = await navigator.serviceWorker.ready;
        const created = await worker.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: PUBLIC_KEY,
        });
        const { p256dh = "", auth = "" } = created.toJSON().keys ?? {};
        const { endpoint } = created;
        if (!(await turnOnNotifications({ endpoint, p256dh, auth }))) {
          throw new Error("not saved");
        }
        setSubscription(created);
      } catch {
        await (await currentSubscription())?.unsubscribe();
        setError("That didn't work. Check your connection and try again.");
      }
    });
  }

  function turnOff(current: PushSubscription) {
    startTransition(async () => {
      await turnOffNotifications(current.endpoint).catch(() => {});
      await current.unsubscribe();
      setSubscription(null);
    });
  }

  return (
    <div className="space-y-3">
      <p>
        {subscription
          ? "This device gets your reminders at the exact time."
          : "Get reminders on this device. Without this, they come by email."}
      </p>
      {error && (
        <p role="alert" className="font-semibold text-berry">
          {error}
        </p>
      )}
      <Button
        variant={subscription ? "secondary" : "primary"}
        disabled={isPending}
        onClick={() => (subscription ? turnOff(subscription) : turnOn())}
      >
        {subscription ? "Turn off notifications" : "Turn on notifications"}
      </Button>
    </div>
  );
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window))
    return null;
  const worker = await navigator.serviceWorker.getRegistration();
  return (await worker?.pushManager.getSubscription()) ?? null;
}

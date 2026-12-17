"use client";

import { Button } from "@/components/button";
import { Slip } from "@/components/slip";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12">
      <Slip>
        <h1 className="font-sign text-2xl">This page didn&apos;t load</h1>
        <p className="mt-1 mb-4">
          We couldn&apos;t reach your records. Nothing has been lost.
        </p>
        <Button onClick={reset}>Try again</Button>
      </Slip>
    </main>
  );
}

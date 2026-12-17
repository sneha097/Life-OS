"use client";

import { Button } from "@/components/button";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-2xl font-semibold">This page didn&apos;t load</h1>
      <p className="mt-2 mb-6 text-muted">
        We couldn&apos;t reach your records. Nothing has been lost.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}

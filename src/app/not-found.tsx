import Link from "next/link";

import { Slip } from "@/components/slip";

export const metadata = { title: "Not found" };

/** For any address that isn't a page. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md items-center px-4">
      <Slip>
        <div className="space-y-3 py-2">
          <h1 className="display text-3xl">Nothing on this shelf</h1>
          <p>This page doesn&apos;t exist, or it moved.</p>
          <Link
            href="/home"
            className="inline-flex min-h-11 items-center rounded-md bg-steel-dark px-4 font-semibold text-white hover:bg-inside"
          >
            Back to your almirah
          </Link>
        </div>
      </Slip>
    </main>
  );
}

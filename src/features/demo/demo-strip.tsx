import { requireUser } from "@/server/auth/session";
import { DEMO_PASSPHRASE, isDemoUser } from "@/server/demo/demo";
import { leaveDemo } from "./actions";

/** A thin strip on every page of the demo account. */
export async function DemoStrip() {
  const { email } = await requireUser();
  if (!isDemoUser(email)) return null;
  return (
    <div className="bg-brass/25 px-4 py-2 text-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p>
          <span className="font-semibold">You&apos;re in the demo.</span>{" "}
          Everyone shares it, and it resets every night. The locker passphrase
          is <code className="font-semibold">{DEMO_PASSPHRASE}</code>.
        </p>
        <form action={leaveDemo}>
          <button type="submit" className="font-semibold underline">
            Make my own account
          </button>
        </form>
      </div>
    </div>
  );
}

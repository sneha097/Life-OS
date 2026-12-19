import Link from "next/link";

import { askBackMessage, settleWords, whatsAppLink } from "@/core/ask-back";

const linkStyle =
  "inline-flex min-h-11 items-center rounded-md px-4 font-semibold transition-colors";

/**
 * Under a person's khata: ask for the money on WhatsApp, or write that it was
 * settled. Writing it goes through the home box, so it's saved like any
 * other message and can be undone.
 */
export function SettleActions({
  name,
  balancePaise,
  upiId,
}: {
  name: string;
  balancePaise: number;
  upiId: string | null;
}) {
  if (balancePaise === 0) return null;
  const settle = `/home?write=${encodeURIComponent(settleWords(name, balancePaise))}`;

  return (
    <div className="mt-5 border-t-2 border-dashed border-rule pt-4">
      <div className="flex flex-wrap gap-3">
        {balancePaise > 0 && (
          <a
            href={whatsAppLink(askBackMessage(name, balancePaise, upiId))}
            target="_blank"
            rel="noreferrer"
            className={`${linkStyle} bg-leaf text-white hover:bg-steel-dark`}
          >
            Ask on WhatsApp
          </a>
        )}
        <Link
          href={settle}
          className={`${linkStyle} bg-ink/10 hover:bg-ink/20`}
        >
          {balancePaise > 0 ? `${name} paid me back` : `I paid ${name} back`}
        </Link>
      </div>
      {balancePaise > 0 && !upiId && (
        <p className="mt-2 text-sm text-muted">
          Add your UPI ID in{" "}
          <Link href="/account" className="underline underline-offset-4">
            Account
          </Link>{" "}
          and it goes in the message too.
        </p>
      )}
    </div>
  );
}

import { formatPaise } from "@/core/money";

/** "name@bank": what people type into GPay or PhonePe to pay someone. */
const UPI_ID = /^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9]{1,63}$/i;

export function isUpiId(value: string): boolean {
  return UPI_ID.test(value.trim());
}

/** A polite nudge, ready to send on WhatsApp. Never sent by LIFE OS itself. */
export function askBackMessage(
  name: string,
  amountPaise: number,
  upiId: string | null,
): string {
  const amount = formatPaise(amountPaise);
  return [
    `Hi ${firstName(name)}, just a reminder about the ${amount} from our hisaab.`,
    upiId && `You can send it to my UPI ID: ${upiId}`,
    "Thanks!",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Opens WhatsApp with the message typed in, so the user picks the chat. */
export function whatsAppLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * The words to write when a balance is settled, in a form the rules read
 * exactly: "Rahul paid me back ₹1,500" or "Paid back ₹1,000 to Mummy".
 */
export function settleWords(name: string, balancePaise: number): string {
  const amount = formatPaise(Math.abs(balancePaise));
  return balancePaise > 0
    ? `${name} paid me back ${amount}`
    : `Paid back ${amount} to ${name}`;
}

function firstName(name: string): string {
  return name.split(" ")[0];
}

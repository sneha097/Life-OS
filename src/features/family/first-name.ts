/** A starting guess for "what does your family call you?". */
export function firstName(user: {
  name: string | null;
  email: string | null;
}): string {
  const full = user.name ?? user.email?.split("@")[0] ?? "";
  return full.split(" ")[0].slice(0, 40);
}

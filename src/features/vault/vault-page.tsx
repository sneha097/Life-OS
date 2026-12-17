import { Slip } from "@/components/slip";

export function VaultPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-4 display text-4xl">{title}</h1>
      <Slip>{children}</Slip>
    </main>
  );
}

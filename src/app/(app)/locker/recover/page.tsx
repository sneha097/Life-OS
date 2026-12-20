import type { Metadata } from "next";

import { RecoverForm } from "@/features/vault/recover-form";
import { VaultPage } from "@/features/vault/vault-page";

export const metadata: Metadata = { title: "Get back into your locker" };

export default async function RecoverPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const { link } = await searchParams;
  return (
    <VaultPage title="Get back in">
      <RecoverForm isLinkOld={link === "old"} />
    </VaultPage>
  );
}

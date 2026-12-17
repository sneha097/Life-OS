import type { Metadata } from "next";

import { Diary } from "@/features/vault/diary";
import { VaultPage } from "@/features/vault/vault-page";
import { getServiceContext } from "@/server/services/context";
import { getVaultPage } from "@/server/services/vault";

export const metadata: Metadata = { title: "Diary" };

export default async function DiaryPage() {
  const { header, items } = await getVaultPage(
    await getServiceContext(),
    "diary",
  );
  return (
    <VaultPage title="Diary">
      <Diary header={header} items={items} />
    </VaultPage>
  );
}

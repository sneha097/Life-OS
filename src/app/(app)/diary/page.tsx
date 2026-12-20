import type { Metadata } from "next";

import { Diary } from "@/features/vault/diary";
import { VaultPage } from "@/features/vault/vault-page";
import { getServiceContext } from "@/server/services/context";
import { getVaultPage } from "@/server/services/vault";
import { recoveryState } from "@/server/vault/recovery";

export const metadata: Metadata = { title: "Diary" };

export default async function DiaryPage() {
  const { header, hasRecovery, items } = await getVaultPage(
    await getServiceContext(),
    "diary",
  );
  return (
    <VaultPage title="Diary">
      <Diary
        header={header}
        recovery={recoveryState(hasRecovery)}
        items={items}
      />
    </VaultPage>
  );
}

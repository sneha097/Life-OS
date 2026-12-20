import type { Metadata } from "next";

import { Locker } from "@/features/vault/locker";
import { VaultPage } from "@/features/vault/vault-page";
import { getServiceContext } from "@/server/services/context";
import { getVaultPage } from "@/server/services/vault";
import { recoveryState } from "@/server/vault/recovery";

export const metadata: Metadata = { title: "Locker" };

export default async function LockerPage() {
  const { header, hasRecovery, items } = await getVaultPage(
    await getServiceContext(),
    "secret",
  );
  return (
    <VaultPage title="Locker">
      <Locker
        header={header}
        recovery={recoveryState(hasRecovery)}
        items={items}
      />
    </VaultPage>
  );
}

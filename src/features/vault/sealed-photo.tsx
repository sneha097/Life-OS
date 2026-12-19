"use client";

import type { VaultItemKind } from "@/server/services/vault";
import { type SealedPhotoRef, useSealedPhoto } from "./items";

/** A locker or diary photo, unlocked only in this browser. */
export function SealedPhoto({
  vaultKey,
  kind,
  id,
  photo,
  alt,
  className = "",
}: {
  vaultKey: CryptoKey;
  kind: VaultItemKind;
  id: string;
  photo: SealedPhotoRef;
  alt: string;
  className?: string;
}) {
  const { url, hasFailed } = useSealedPhoto(vaultKey, kind, id, photo);
  if (hasFailed) {
    return <p className="text-berry">This photo couldn&apos;t be opened.</p>;
  }
  if (!url) {
    return (
      <div className={`grid place-items-center bg-ink/10 ${className}`}>
        <span className="text-sm text-muted">Unlocking…</span>
      </div>
    );
  }
  return (
    // A local, decrypted copy: Next's image optimiser can't see it.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} className={`object-cover ${className}`} />
  );
}

import "server-only";

import { createSupabaseClient } from "@/server/auth/supabase";

const BUCKET = "bills";
const LINK_SECONDS = 60;

/** Vercel accepts requests of up to 4.5 MB, so this leaves some room. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export type FileType =
  "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

/** Checks the first bytes, because a file's name and type can lie. */
export function detectFileType(bytes: Uint8Array): FileType | null {
  const startsWith = (signature: number[], at = 0) =>
    signature.every((byte, index) => bytes[at + index] === byte);

  if (startsWith([0x25, 0x50, 0x44, 0x46])) return "application/pdf";
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  return null;
}

/** Each person has a private folder. Storage policies enforce it. */
export async function saveFile(
  userId: string,
  inputId: string,
  bytes: Uint8Array,
  type: FileType,
): Promise<string> {
  const path = `${userId}/${inputId}`;
  const supabase = await createSupabaseClient();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: type });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

export async function removeFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = await createSupabaseClient();
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw new Error(`Delete failed: ${error.message}`);
}

/** A link that works for one minute, so it can't be shared by accident. */
export async function createFileLink(path: string): Promise<string | null> {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, LINK_SECONDS);
  return data?.signedUrl ?? null;
}

/**
 * Locker and diary photos, encrypted on the device before they arrive. This
 * bucket only takes opaque bytes; nobody here can tell what's in them.
 */
const SEALED_BUCKET = "sealed";

export function sealedPath(userId: string, itemId: string): string {
  return `${userId}/${itemId}`;
}

export async function saveSealed(path: string, bytes: Uint8Array) {
  const supabase = await createSupabaseClient();
  const { error } = await supabase.storage
    .from(SEALED_BUCKET)
    .upload(path, bytes, { contentType: "application/octet-stream" });
  if (error) throw new Error(`Upload failed: ${error.message}`);
}

export async function readSealed(path: string): Promise<Blob | null> {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.storage.from(SEALED_BUCKET).download(path);
  return data;
}

/** Missing files are fine: not every entry has a photo. */
export async function removeSealed(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = await createSupabaseClient();
  await supabase.storage.from(SEALED_BUCKET).remove(paths);
}

/** Every sealed photo in a person's folder, to remove them all at once. */
export async function listSealed(userId: string): Promise<string[]> {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.storage
    .from(SEALED_BUCKET)
    .list(userId, { limit: 1000 });
  return (data ?? []).map((file) => `${userId}/${file.name}`);
}

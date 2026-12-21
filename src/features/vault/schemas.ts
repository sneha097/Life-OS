import { z } from "zod";

const base64 = (maxLength: number) => z.base64().min(1).max(maxLength);

export const vaultHeaderSchema = z.object({
  salt: base64(64),
  iterations: z.int().min(600_000).max(10_000_000),
  wrappedKey: base64(128),
  wrapIv: base64(32),
});

export const recoveryLockSchema = z.object({
  wrappedKey: base64(128),
  iv: base64(32),
});

export const newRecoverySchema = z.object({
  lock: recoveryLockSchema,
  recoveryKey: base64(64),
});

const base64Url = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9_-]+$/);

export const newPasskeySchema = z.object({
  credentialId: base64Url(1400),
  salt: base64Url(64),
  wrappedKey: base64(128),
  iv: base64(32),
  label: z.string().trim().min(1).max(60),
});

export const vaultItemSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["secret", "diary"]),
  iv: base64(32),
  ciphertext: base64(60_000),
});

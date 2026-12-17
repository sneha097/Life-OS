import { beforeAll, expect, it } from "vitest";

import {
  changePassphrase,
  createVault,
  open,
  seal,
  unlockVault,
} from "@/core/vault/crypto";

let vault: Awaited<ReturnType<typeof createVault>>;
beforeAll(async () => {
  vault = await createVault("mango lassi on the terrace");
});

it("opens with the right passphrase only", async () => {
  const key = await unlockVault("mango lassi on the terrace", vault.header);
  const sealed = await seal(vault.key, { secret: "abc123" }, "secret:1");
  expect(await open(key!, sealed, "secret:1")).toEqual({ secret: "abc123" });

  expect(await unlockVault("mango lassi on the roof", vault.header)).toBeNull();
});

it("stores nothing readable", async () => {
  const sealed = await seal(vault.key, { secret: "abc123" }, "secret:1");
  const stored = JSON.stringify([sealed, vault.header]);
  expect(stored).not.toContain("abc123");
  expect(atob(sealed.ciphertext)).not.toContain("abc123");
});

it("never encrypts the same thing the same way twice", async () => {
  const first = await seal(vault.key, "same", "secret:1");
  const second = await seal(vault.key, "same", "secret:1");
  expect(first.iv).not.toBe(second.iv);
  expect(first.ciphertext).not.toBe(second.ciphertext);
});

it("refuses an entry that was changed or moved", async () => {
  const sealed = await seal(vault.key, "hello", "secret:1");
  await expect(open(vault.key, sealed, "secret:2")).rejects.toThrow();

  const bytes = atob(sealed.ciphertext);
  const changed = btoa(
    String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1),
  );
  await expect(
    open(vault.key, { ...sealed, ciphertext: changed }, "secret:1"),
  ).rejects.toThrow();
});

it("doesn't let page code read the key", async () => {
  await expect(crypto.subtle.exportKey("raw", vault.key)).rejects.toThrow();
});

it("changes the passphrase without touching the entries", async () => {
  const sealed = await seal(vault.key, "hello", "secret:1");
  const old = "mango lassi on the terrace";
  expect(
    await changePassphrase("wrong", "new one here", vault.header),
  ).toBeNull();

  const header = await changePassphrase(old, "new one here", vault.header);
  expect(await unlockVault(old, header!)).toBeNull();
  const key = await unlockVault("new one here", header!);
  expect(await open(key!, sealed, "secret:1")).toBe("hello");
});

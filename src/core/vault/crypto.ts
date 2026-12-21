/**
 * Encryption for the locker and the diary. It runs only in the browser, so the
 * server never sees a passphrase, a key or a readable entry.
 *
 *   passphrase --PBKDF2--> wrapping key --unlocks--> data key --> entries
 *
 * Entries use a random data key instead of the passphrase itself, so a
 * passphrase change only has to re-lock one key, not every entry.
 *
 * Email recovery, if the user wants it, adds a second lock on the same data
 * key, opened by a random recovery key. The server keeps that recovery key
 * sealed and hands it back only after a fresh email link.
 *
 *   recovery key --unlocks--> data key
 */

/** OWASP's recommendation for PBKDF2 with SHA-256. */
const ITERATIONS = 600_000;
export const MIN_PASSPHRASE_LENGTH = 10;

/** Stored on the server. Useless without the passphrase. */
export interface VaultHeader {
  salt: string;
  iterations: number;
  wrappedKey: string;
  wrapIv: string;
}

export interface Sealed {
  iv: string;
  ciphertext: string;
}

/** The second lock. Useless without the recovery key. */
export interface RecoveryLock {
  wrappedKey: string;
  iv: string;
}

/** A fresh second lock, and the key that opens it, for the server to seal. */
export interface NewRecovery {
  lock: RecoveryLock;
  recoveryKey: string;
}

export async function createVault(
  passphrase: string,
  withRecovery = false,
): Promise<{
  header: VaultHeader;
  key: CryptoKey;
  recovery: NewRecovery | null;
}> {
  const dataKey = randomBytes(32);
  return {
    header: await wrapDataKey(dataKey, passphrase),
    key: await importDataKey(dataKey),
    recovery: withRecovery ? await makeRecovery(dataKey) : null,
  };
}

/** Adds email recovery to a locker. Returns null when the passphrase is wrong. */
export async function addRecovery(
  passphrase: string,
  header: VaultHeader,
): Promise<NewRecovery | null> {
  const dataKey = await unwrapDataKey(passphrase, header);
  return dataKey && makeRecovery(dataKey);
}

/**
 * Opens the locker with the recovery key and locks it with a new passphrase.
 * The recovery key is replaced too, since it has now left the server.
 * Returns null when the recovery key doesn't fit.
 */
export async function recoverVault(
  recoveryKey: string,
  lock: RecoveryLock,
  newPassphrase: string,
): Promise<{
  header: VaultHeader;
  key: CryptoKey;
  recovery: NewRecovery;
} | null> {
  let dataKey: Bytes;
  try {
    const opener = await importRecoveryKey(fromBase64(recoveryKey));
    dataKey = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(lock.iv), additionalData: RECOVERY },
        opener,
        fromBase64(lock.wrappedKey),
      ),
    );
  } catch {
    return null;
  }
  return {
    header: await wrapDataKey(dataKey, newPassphrase),
    key: await importDataKey(dataKey),
    recovery: await makeRecovery(dataKey),
  };
}

/** Returns null when the passphrase is wrong. */
export async function unlockVault(
  passphrase: string,
  header: VaultHeader,
): Promise<CryptoKey | null> {
  const dataKey = await unwrapDataKey(passphrase, header);
  return dataKey && importDataKey(dataKey);
}

/**
 * Locks the same data key with a new passphrase, so no entry has to change.
 * Returns null when the old passphrase is wrong.
 */
export async function changePassphrase(
  oldPassphrase: string,
  newPassphrase: string,
  header: VaultHeader,
): Promise<VaultHeader | null> {
  const dataKey = await unwrapDataKey(oldPassphrase, header);
  return dataKey && wrapDataKey(dataKey, newPassphrase);
}

/**
 * `context` ties an entry to its id and kind. If a stored entry were moved or
 * swapped with another one, it would refuse to open.
 */
export async function seal(
  key: CryptoKey,
  value: unknown,
  context: string,
): Promise<Sealed> {
  const iv = randomBytes(12); // a new one every time: reuse breaks AES-GCM
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encode(context) },
    key,
    encode(JSON.stringify(value)),
  );
  return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
}

/** Throws if the entry was changed or the key is wrong. */
export async function open(
  key: CryptoKey,
  sealed: Sealed,
  context: string,
): Promise<unknown> {
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(sealed.iv),
      additionalData: encode(context),
    },
    key,
    fromBase64(sealed.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

/** For a photo: the same lock as an entry, but for raw bytes. */
export async function sealBytes(
  key: CryptoKey,
  bytes: Uint8Array,
  context: string,
): Promise<{ iv: string; data: Uint8Array }> {
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encode(context) },
    key,
    bytes as BufferSource,
  );
  return { iv: toBase64(iv), data: new Uint8Array(data) };
}

/** Throws if the photo was changed or the key is wrong. */
export async function openBytes(
  key: CryptoKey,
  data: ArrayBuffer,
  iv: string,
  context: string,
): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(iv), additionalData: encode(context) },
    key,
    data,
  );
}

/** A copy of the data key, locked by a secret from a passkey. */
export interface PasskeyLock {
  wrappedKey: string;
  iv: string;
}

const PASSKEY = new TextEncoder().encode("passkey") as Uint8Array<ArrayBuffer>;

/**
 * Locks a copy of the data key with the secret a passkey gave back.
 * Returns null when the passphrase is wrong.
 */
export async function lockForPasskey(
  passphrase: string,
  header: VaultHeader,
  secret: Uint8Array<ArrayBuffer>,
): Promise<PasskeyLock | null> {
  const dataKey = await unwrapDataKey(passphrase, header);
  if (!dataKey) return null;
  const iv = randomBytes(12);
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: PASSKEY },
    await passkeyWrappingKey(secret),
    dataKey,
  );
  return { wrappedKey: toBase64(new Uint8Array(wrapped)), iv: toBase64(iv) };
}

/** Opens the locker with a passkey's secret. Null if it isn't the right one. */
export async function openWithPasskey(
  secret: Uint8Array<ArrayBuffer>,
  lock: PasskeyLock,
): Promise<CryptoKey | null> {
  try {
    const dataKey = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(lock.iv), additionalData: PASSKEY },
      await passkeyWrappingKey(secret),
      fromBase64(lock.wrappedKey),
    );
    return importDataKey(new Uint8Array(dataKey));
  } catch {
    return null;
  }
}

/** The passkey's secret is random already. HKDF just shapes it into a key. */
async function passkeyWrappingKey(
  secret: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", secret, "HKDF", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info: new TextEncoder().encode("life-os locker passkey"),
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

const RECOVERY = new TextEncoder().encode(
  "recovery",
) as Uint8Array<ArrayBuffer>;

async function makeRecovery(dataKey: Bytes): Promise<NewRecovery> {
  const recoveryKey = randomBytes(32);
  const iv = randomBytes(12);
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: RECOVERY },
    await importRecoveryKey(recoveryKey),
    dataKey,
  );
  return {
    lock: { wrappedKey: toBase64(new Uint8Array(wrapped)), iv: toBase64(iv) },
    recoveryKey: toBase64(recoveryKey),
  };
}

function importRecoveryKey(bytes: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

async function wrapDataKey(
  dataKey: Bytes,
  passphrase: string,
): Promise<VaultHeader> {
  const salt = randomBytes(16);
  const wrapIv = randomBytes(12);
  const wrappingKey = await deriveKey(passphrase, salt, ITERATIONS);
  const wrappedKey = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: wrapIv },
    wrappingKey,
    dataKey,
  );
  return {
    salt: toBase64(salt),
    iterations: ITERATIONS,
    wrappedKey: toBase64(new Uint8Array(wrappedKey)),
    wrapIv: toBase64(wrapIv),
  };
}

async function unwrapDataKey(
  passphrase: string,
  header: VaultHeader,
): Promise<Bytes | null> {
  const wrappingKey = await deriveKey(
    passphrase,
    fromBase64(header.salt),
    header.iterations,
  );
  try {
    const dataKey = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(header.wrapIv) },
      wrappingKey,
      fromBase64(header.wrappedKey),
    );
    return new Uint8Array(dataKey);
  } catch {
    return null;
  }
}

async function deriveKey(
  passphrase: string,
  salt: Bytes,
  iterations: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    encode(passphrase.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Not extractable: code on the page can use the key but can't read it. */
function importDataKey(bytes: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

type Bytes = Uint8Array<ArrayBuffer>;

const encode = (text: string): Bytes => new TextEncoder().encode(text) as Bytes;
const randomBytes = (length: number): Bytes =>
  crypto.getRandomValues(new Uint8Array(length));

function toBase64(bytes: Bytes): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text: string): Bytes {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}

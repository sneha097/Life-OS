/**
 * Encryption for the locker and the diary. It runs only in the browser, so the
 * server never sees a passphrase, a key or a readable entry.
 *
 *   passphrase --PBKDF2--> wrapping key --unlocks--> data key --> entries
 *
 * Entries use a random data key instead of the passphrase itself, so a
 * passphrase change only has to re-lock one key, not every entry.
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

export async function createVault(
  passphrase: string,
): Promise<{ header: VaultHeader; key: CryptoKey }> {
  const dataKey = randomBytes(32);
  return {
    header: await wrapDataKey(dataKey, passphrase),
    key: await importDataKey(dataKey),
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

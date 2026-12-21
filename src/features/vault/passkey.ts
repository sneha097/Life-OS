/**
 * Fingerprint and face unlock, using passkeys with the PRF extension.
 *
 * The passkey isn't used to log in. We ask it for a secret instead: given the
 * same salt, the same passkey always returns the same 32 bytes, and only after
 * a fingerprint or face check. That secret locks a copy of the locker's key.
 * It never leaves this device, and the server only sees the locked copy.
 */

export interface PasskeySecret {
  credentialId: string;
  secret: Uint8Array<ArrayBuffer>;
}

export type PasskeyResult =
  | ({ status: "ok"; salt: string } & PasskeySecret)
  | { status: "unsupported" }
  | { status: "cancelled" };

/** Browsers without passkeys at all. Some with passkeys still lack PRF. */
export function hasPasskeys(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function"
  );
}

/** Makes a passkey on this device and gets its secret. */
export async function createPasskey(account: {
  email: string;
  name: string;
}): Promise<PasskeyResult> {
  if (!hasPasskeys()) return { status: "unsupported" };
  const salt = randomBytes(32);

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.create({
      publicKey: {
        rp: { name: "LIFE OS" },
        // A new random id each time, so a second device never replaces the first.
        user: {
          id: randomBytes(16),
          name: account.email,
          displayName: `${account.name} (locker)`,
        },
        challenge: randomBytes(32),
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          residentKey: "preferred",
          userVerification: "required",
        },
        timeout: 60_000,
        extensions: { prf: { eval: { first: salt } } },
      },
    })) as PublicKeyCredential | null;
  } catch {
    return { status: "cancelled" };
  }
  if (!credential) return { status: "cancelled" };

  const prf = credential.getClientExtensionResults().prf;
  if (!prf?.enabled) return { status: "unsupported" };

  const credentialId = toBase64Url(new Uint8Array(credential.rawId));
  const saltText = toBase64Url(salt);
  // Some devices give the secret straight away. Others need a second touch.
  const first = prf.results?.first;
  if (first) {
    return {
      status: "ok",
      credentialId,
      salt: saltText,
      secret: toBytes(first),
    };
  }
  const later = await getPasskeySecret([{ credentialId, salt: saltText }]);
  return later
    ? { status: "ok", salt: saltText, ...later }
    : { status: "cancelled" };
}

/** Asks for a fingerprint or face, and returns the secret of whichever passkey was used. */
export async function getPasskeySecret(
  passkeys: { credentialId: string; salt: string }[],
): Promise<PasskeySecret | null> {
  if (!hasPasskeys() || passkeys.length === 0) return null;
  try {
    const credential = (await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        allowCredentials: passkeys.map(({ credentialId }) => ({
          type: "public-key" as const,
          id: fromBase64Url(credentialId),
        })),
        userVerification: "required",
        timeout: 60_000,
        extensions: {
          prf: {
            evalByCredential: Object.fromEntries(
              passkeys.map(({ credentialId, salt }) => [
                credentialId,
                { first: fromBase64Url(salt) },
              ]),
            ),
          },
        },
      },
    })) as PublicKeyCredential | null;
    const first = credential?.getClientExtensionResults().prf?.results?.first;
    if (!credential || !first) return null;
    return {
      credentialId: toBase64Url(new Uint8Array(credential.rawId)),
      secret: toBytes(first),
    };
  } catch {
    return null;
  }
}

/** "Chrome on Windows", to tell devices apart in Account. */
export function describeThisDevice(): string {
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Chrome\//.test(agent)
      ? "Chrome"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Safari\//.test(agent)
          ? "Safari"
          : "Browser";
  const system = /Android/.test(agent)
    ? "Android"
    : /iPhone|iPad/.test(agent)
      ? "iPhone"
      : /Windows/.test(agent)
        ? "Windows"
        : /Mac OS/.test(agent)
          ? "Mac"
          : /Linux/.test(agent)
            ? "Linux"
            : "this device";
  return `${browser} on ${system}`;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(length));
}

function toBytes(source: BufferSource): Uint8Array<ArrayBuffer> {
  const view =
    source instanceof ArrayBuffer
      ? new Uint8Array(source)
      : new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  return new Uint8Array(view);
}

function toBase64Url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const plain = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(plain, (char) => char.charCodeAt(0));
}

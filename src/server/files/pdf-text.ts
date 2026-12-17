import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

const MIN_USEFUL_CHARACTERS = 40;

/** Returns null for scanned PDFs, which are pictures with no text inside. */
export async function extractPdfText(
  bytes: Uint8Array,
): Promise<string | null> {
  try {
    // unpdf takes ownership of the bytes it gets, so give it a copy.
    const pdf = await getDocumentProxy(bytes.slice());
    const { text } = await extractText(pdf, { mergePages: true });
    return text.trim().length >= MIN_USEFUL_CHARACTERS ? text : null;
  } catch {
    return null; // damaged or password-protected
  }
}

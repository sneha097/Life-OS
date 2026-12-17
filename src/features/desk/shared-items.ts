const SHARED_CACHE = "shared";

/** Picks up what another app shared, once. See receiveShare in public/sw.js. */
export async function takeSharedItems(): Promise<{
  text: string | null;
  file: File | null;
}> {
  if (!("caches" in window) || !(await caches.has(SHARED_CACHE))) {
    return { text: null, file: null };
  }
  const cache = await caches.open(SHARED_CACHE);
  const [text, file] = await Promise.all([
    cache.match("/shared/text"),
    cache.match("/shared/file"),
  ]);
  await caches.delete(SHARED_CACHE);

  return {
    text: text ? await text.text() : null,
    file: file
      ? new File(
          [await file.blob()],
          decodeURIComponent(file.headers.get("X-File-Name") ?? "Bill"),
          { type: file.headers.get("Content-Type") ?? "" },
        )
      : null,
  };
}

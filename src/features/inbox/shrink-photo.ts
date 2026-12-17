const MAX_SIDE = 1600;
const QUALITY = 0.82;

/**
 * Phone photos are often 5 MB or more. This makes them a few hundred KB before
 * they're uploaded: quicker on mobile data, and still sharp enough to read.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  const image = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY),
  );
  return blob && blob.size < file.size
    ? new File([blob], file.name, { type: "image/jpeg" })
    : file;
}

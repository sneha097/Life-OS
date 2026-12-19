/**
 * A saved photo. Its address is LIFE OS's own, which checks the photo belongs
 * to the viewer and hands out a link that expires after a minute.
 */
export function Photo({
  inputId,
  alt,
  className = "",
}: {
  inputId: string;
  alt: string;
  className?: string;
}) {
  return (
    // A plain img: Next's optimiser can't fetch private, short-lived links.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/files/${inputId}`}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={`bg-ink/10 object-cover ${className}`}
    />
  );
}

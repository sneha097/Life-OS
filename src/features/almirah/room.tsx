/** The desk and the almirah: side by side when there's space, else stacked. */
export function Room({
  desk,
  almirah,
}: {
  desk: React.ReactNode;
  almirah: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-2xl gap-10 xl:max-w-none xl:grid-cols-[minmax(0,1fr)_minmax(0,39rem)] xl:items-start xl:gap-14">
      <div className="min-w-0">{desk}</div>
      <div className="min-w-0 xl:sticky xl:top-4">{almirah}</div>
    </div>
  );
}

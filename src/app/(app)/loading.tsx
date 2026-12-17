export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading"
      className="mx-auto w-full max-w-2xl animate-pulse px-4 py-6"
    >
      <div className="h-10 w-48 rounded-md bg-ink/10" />
      <div className="mt-5 h-40 bg-ink/10" />
    </main>
  );
}

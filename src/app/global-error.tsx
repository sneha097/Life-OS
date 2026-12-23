"use client";

/**
 * The last safety net, for an error in the root layout itself. It replaces
 * the whole page, so it brings its own <html> and plain styles.
 */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#d7e7ef",
          color: "#0f2e2c",
          display: "grid",
          placeItems: "center",
          minHeight: "100svh",
          margin: 0,
          padding: "1rem",
        }}
      >
        <main style={{ maxWidth: "28rem" }}>
          <h1>LIFE OS didn&apos;t load</h1>
          <p>Nothing you saved has been lost. Try again in a moment.</p>
          <button
            type="button"
            onClick={reset}
            style={{
              minHeight: "2.75rem",
              padding: "0 1rem",
              fontWeight: 600,
              background: "#0c4f4a",
              color: "white",
              border: 0,
              borderRadius: "0.375rem",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

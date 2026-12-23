import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** The card shown when someone shares a LIFE OS link. */
export const alt = "LIFE OS: stop texting yourself";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SHELF = ["Parked at B2, pillar 14", "PNR 4521890765", "Wifi: Singh_Home"];

/** The handwriting font the app uses for notes. Read once, at build time. */
function kalam(weight: 400 | 700) {
  return readFile(
    join(
      process.cwd(),
      `node_modules/@fontsource/kalam/files/kalam-latin-${weight}-normal.woff`,
    ),
  );
}

export default async function OpenGraphImage() {
  const [regular, bold] = await Promise.all([kalam(400), kalam(700)]);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#d7e7ef",
        padding: 72,
        gap: 64,
        color: "#0f2e2c",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
          LIFE OS
        </div>
        <div
          style={{
            fontFamily: "Kalam",
            fontSize: 108,
            fontWeight: 700,
            lineHeight: 1.05,
            marginTop: 44,
          }}
        >
          Stop texting yourself.
        </div>
        <div style={{ fontSize: 34, marginTop: 36, lineHeight: 1.3 }}>
          Bills, money, passwords and where you parked, in English or Hinglish.
        </div>
      </div>
      {/* A small almirah: shelf notes, a locker, two drawers. */}
      <div
        style={{
          width: 360,
          display: "flex",
          flexDirection: "column",
          background: "#0b5049",
          padding: 20,
          gap: 16,
          borderRadius: 8,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {SHELF.map((note) => (
            <div
              key={note}
              style={{
                background: "white",
                padding: "8px 14px",
                fontFamily: "Kalam",
                fontSize: 26,
              }}
            >
              {note}
            </div>
          ))}
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#07332f",
          }}
        >
          <div
            style={{
              width: 110,
              height: 110,
              borderRadius: 999,
              border: "14px solid #f2b33d",
            }}
          />
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {["Bills", "Money"].map((drawer) => (
            <div
              key={drawer}
              style={{
                flex: 1,
                display: "flex",
                justifyContent: "center",
                background: "#0f6a61",
                color: "#f2b33d",
                padding: 14,
                fontSize: 26,
                fontWeight: 700,
              }}
            >
              {drawer}
            </div>
          ))}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Kalam", data: regular, weight: 400 },
        { name: "Kalam", data: bold, weight: 700 },
      ],
    },
  );
}

import type { MetadataRoute } from "next";

/** Lets people install LIFE OS, and share into it from WhatsApp or SMS. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "LIFE OS",
    short_name: "LIFE OS",
    description: "Everything you text yourself, kept where you can find it.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#d7e7ef",
    theme_color: "#d7e7ef",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Locker", url: "/locker" },
      { name: "Bills", url: "/bills" },
    ],
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "file", accept: ["image/*", "application/pdf"] }],
      },
    },
  };
}

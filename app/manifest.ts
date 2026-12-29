import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BAÜN Staj Merkezi",
    short_name: "Staj",
    description: "Staj başvurusu, takip ve bildirimler",
    lang: "tr",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f8fa",
    theme_color: "#002f53",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cognivo",
    short_name: "Cognivo",
    description: "Daily aptitude challenges and brain games — the antidote to brain rot.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFBF3",
    theme_color: "#6C5CE7",
    icons: [{ src: "/icon.png", sizes: "1024x1024", type: "image/png", purpose: "any" }],
  };
}

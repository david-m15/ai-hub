import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI.com",
    short_name: "AI.com",
    description: "A local-first AI workspace powered by Ollama.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0f14",
    theme_color: "#4f46e5",
    orientation: "portrait-primary",
  };
}

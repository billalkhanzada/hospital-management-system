import type { MetadataRoute } from "next";

// Lets people install the app on a phone or computer.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tendwell", short_name: "Tendwell", description: "Clinic management for every location", start_url: "/dashboard", display: "standalone", background_color: "#f2f5f6", theme_color: "#0f2f3f",
    icons: [{ src: "/app-icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}

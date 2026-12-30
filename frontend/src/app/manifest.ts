import type { MetadataRoute } from "next";
import { HOME, IS_OWNER_SITE } from "@/lib/site";

// Lets people install the app on a phone or computer.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: IS_OWNER_SITE ? "Caremint Owner" : "Caremint", short_name: IS_OWNER_SITE ? "Owner" : "Caremint", description: "Clinic management for every branch", start_url: HOME, display: "standalone", background_color: "#f7f9fa", theme_color: "#f7f9fa",
    icons: [{ src: "/app-icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}

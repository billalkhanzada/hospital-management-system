import type { NextConfig } from "next";

const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100/api").origin;
const isDevelopment = process.env.NODE_ENV === "development";

// Next.js needs inline scripts to start the page. Development also needs eval and a websocket.
const contentPolicy = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: ${apiOrigin}`, "font-src 'self'",
  `connect-src 'self' ${apiOrigin}${isDevelopment ? " ws:" : ""}`, "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Both websites can run at the same time, so each has its own build folder.
  distDir: process.env.NEXT_PUBLIC_SITE === "owner" ? ".next-owner" : ".next",
  turbopack: { root: import.meta.dirname },
  headers: async () => [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }, {
    source: "/:path*",
    headers: [
      { key: "Content-Security-Policy", value: contentPolicy }, { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" }, { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
    ],
  }],
};

export default nextConfig;

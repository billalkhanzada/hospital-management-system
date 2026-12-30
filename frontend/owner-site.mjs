// Runs this website as the product owner's website, for example: node owner-site.mjs dev -p 3200
process.env.NEXT_PUBLIC_SITE = "owner";
await import("next/dist/bin/next");

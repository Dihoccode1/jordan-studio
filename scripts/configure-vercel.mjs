import fs from "node:fs/promises";
const raw = process.argv[2];
if (!raw)
  throw new Error(
    "Usage: node scripts/configure-vercel.mjs https://your-api.onrender.com",
  );
const url = new URL(raw);
if (
  url.protocol !== "https:" ||
  url.username ||
  url.password ||
  url.search ||
  url.hash ||
  url.pathname !== "/"
)
  throw new Error(
    "Pass a plain HTTPS API origin without credentials or a path.",
  );
const config = {
  $schema: "https://openapi.vercel.sh/vercel.json",
  framework: "vite",
  buildCommand: "npm run build",
  outputDirectory: "apps/web/dist",
  rewrites: [
    { source: "/api/:path*", destination: url.origin + "/api/:path*" },
    { source: "/:path*", destination: "/index.html" },
  ],
  headers: [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    },
  ],
};
await fs.writeFile("vercel.json", JSON.stringify(config, null, 2) + "\n");
console.log("Configured Vercel proxy for", url.origin);

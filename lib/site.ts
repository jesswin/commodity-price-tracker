export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "http://localhost:3000")
  .replace(/\/$/, "")
  .replace(/^(?!https?:\/\/)/, "https://");

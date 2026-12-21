/** @type {import('next').NextConfig} */
// The launcher keeps its production output separate from `next dev`.
const nextConfig =
  process.env.LIVE_STUDIO_PROD === "1" ? { distDir: ".next-studio" } : {};

export default nextConfig

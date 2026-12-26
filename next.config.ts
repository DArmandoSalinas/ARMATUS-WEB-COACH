import type { NextConfig } from "next";

const API_URL =
  process.env.ARMATUS_API_URL?.trim().replace(/\/$/, "") ||
  "https://astonishing-reverence-production.up.railway.app";

const nextConfig: NextConfig = {
  transpilePackages: ["@react-pdf/renderer"],
  // Shared athlete reports open on our own domain; the API renders the page.
  // Legal pages live on armatus.app; old or typed links on armatus.space go there.
  async redirects() {
    const privacy = "https://www.armatus.app/legal/privacy";
    const terms = "https://www.armatus.app/legal/terms";
    return [
      { source: "/privacy", destination: privacy, permanent: true },
      { source: "/legal/privacy", destination: privacy, permanent: true },
      { source: "/terms", destination: terms, permanent: true },
      { source: "/legal/terms", destination: terms, permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/informe/:token", destination: `${API_URL}/api/coach-reports/share/:token` },
    ];
  },
};

export default nextConfig;

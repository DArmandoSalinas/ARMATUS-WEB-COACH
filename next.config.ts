import type { NextConfig } from "next";

const API_URL =
  process.env.ARMATUS_API_URL?.trim().replace(/\/$/, "") ||
  "https://astonishing-reverence-production.up.railway.app";

const nextConfig: NextConfig = {
  transpilePackages: ["@react-pdf/renderer"],
  // Shared athlete reports open on our own domain; the API renders the page.
  async rewrites() {
    return [
      { source: "/informe/:token", destination: `${API_URL}/api/coach-reports/share/:token` },
    ];
  },
};

export default nextConfig;

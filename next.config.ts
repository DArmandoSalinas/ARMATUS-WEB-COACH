import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@react-pdf/renderer"],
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
  // Shared routine and athlete report links must not be indexed, and must not
  // leak their URL (which grants access) through the Referer header.
  async headers() {
    const shared = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      { source: "/rutina/:path*", headers: shared },
      { source: "/informe/:path*", headers: shared },
    ];
  },
};

export default nextConfig;

/** @type {import('next').NextConfig} */
export default {
  outputFileTracingIncludes: { "/api/[...pad]": ["./data/woorden.txt"], "/test-results": ["./data/woorden.txt"] },
  headers: async () => [
    // Geen Spelkamer in een kader op een andere site, en de browser raadt geen bestandssoorten.
    {
      source: "/:pad*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
    { source: "/woorden.txt", headers: [{ key: "cache-control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    { source: "/letters/:p*", headers: [{ key: "cache-control", value: "public, max-age=31536000, immutable" }] },
  ],
};

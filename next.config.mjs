/** @type {import('next').NextConfig} */
export default {
  outputFileTracingIncludes: { "/api/[...pad]": ["./data/woorden.txt"], "/test-results": ["./data/woorden.txt"] },
  headers: async () => [
    { source: "/woorden.txt", headers: [{ key: "cache-control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    { source: "/letters/:p*", headers: [{ key: "cache-control", value: "public, max-age=31536000, immutable" }] },
  ],
};

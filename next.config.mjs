/** @type {import('next').NextConfig} */
export default {
  outputFileTracingIncludes: { "/api/[...pad]": ["./data/woorden.txt"], "/test-results": ["./data/woorden.txt"] },
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Dockerfile sets NEXT_STANDALONE=true and copies .next/standalone.
  // Locally it stays off, so `npm start` (next start) keeps working.
  output: process.env.NEXT_STANDALONE === 'true' ? 'standalone' : undefined,
  reactStrictMode: true,
};

module.exports = nextConfig;

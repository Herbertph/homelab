import type { NextConfig } from 'next'
import path from 'node:path'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(process.cwd()),
  reactStrictMode: true,
  devIndicators: false,
  // The Playwright suite runs two dev servers side by side; NEXT_DIST_DIR keeps
  // their build caches apart. Unset in production (defaults to .next).
  distDir: process.env.NEXT_DIST_DIR || '.next',
}

export default nextConfig

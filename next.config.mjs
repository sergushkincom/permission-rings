/** @type {import('next').NextConfig} */
const nextConfig = {
  // Cloudflare Pages serves the files in `out`. There is no Next server.
  output: 'export',
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig

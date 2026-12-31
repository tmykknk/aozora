/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next.js 16がdev起動時に生成するAGENTS.mdを無効化（リポジトリのAGENTS.mdと競合するため）
  agentRules: false,
  experimental: {
    // Next.js 16のアップグレード案内（AGENTS.md生成）を無効化
    agentUpgrade: false,
  },
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

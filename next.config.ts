import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 是原生模块,交给 Node 运行时加载,不要打包进产物
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Agent SDK는 플랫폼별 실행 파일을 따로 띄우므로 번들하지 않고, 실행 파일을 함수에 꼭 넣는다.
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk"],
  outputFileTracingIncludes: {
    "/api/spike": ["./node_modules/@anthropic-ai/claude-agent-sdk-linux-*/**/*"],
    "/api/stage": ["./node_modules/@anthropic-ai/claude-agent-sdk-linux-*/**/*"],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

export const brandLogos: Record<string, string> = {
  github: "github", linkedin: "linkedin", react: "react", "next.js": "nextjs",
  typescript: "typescript", javascript: "javascript",
  "tailwind css": "tailwindcss", bootstrap: "bootstrap", jquery: "jquery",
  webrtc: "webrtc",
  "node.js": "nodejs", fastify: "fastify",
  php: "php", prisma: "prisma", supabase: "supabase",
  "supabase edge functions": "supabase", "supabase auth": "supabase", "supabase storage": "supabase",
  "@fastify/websocket": "fastify", "@fastify/cors": "fastify", "@fastify/helmet": "fastify",
  "@fastify/rate-limit": "fastify", "@fastify/jwt": "fastify",
  mysql: "mysql", postgresql: "postgresql", pg: "postgresql", sqlite: "sqlite", redis: "redis", openai: "openai",
  claude: "claude", opencode: "opencode", gemini: "googlegemini", "google gemini": "googlegemini",
  deepseek: "deepseek", glm: "zai", "z.ai": "zai", zhipu: "zai", "zhipu ai": "zai", chatglm: "zai",
  docker: "docker", "docker compose": "docker",
  "github actions": "githubactions", vercel: "vercel",
  git: "git", vite: "vite",
  flutter: "flutter", dart: "dart", leaflet: "leaflet", "better auth": "betterauth",
  "tensorflow.js": "tensorflow", "mapbox gl js": "mapbox", render: "render",
};

export function brandLogo(name: string) {
  return brandLogos[name.trim().toLowerCase()];
}

export const monochromeLogos = new Set([
  "github", "fastify", "prisma", "vercel",
  "webrtc", "openai", "opencode", "leaflet", "betterauth", "mapbox", "render",
]);

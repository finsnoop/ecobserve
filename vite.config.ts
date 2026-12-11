import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
/** Replaces BUILD_VERSION_PLACEHOLDER in index.html: a constant in dev (no reload loop), a timestamp (or BUILD_VERSION) in builds. */
const buildVersion = (): Plugin => ({
  name: "build-version",
  transformIndexHtml: {
    order: "pre",
    handler(html, ctx) {
      const version = ctx.server ? "dev" : process.env.BUILD_VERSION || String(Math.floor(Date.now() / 1000));
      return html.replace(/BUILD_VERSION_PLACEHOLDER/g, version);
    },
  },
});

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    buildVersion(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./backend/src/shared"),
    },
  },
}));

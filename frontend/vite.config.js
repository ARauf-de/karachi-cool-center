import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Local development: /api is proxied to the backend, so the auth cookies stay first-party
// (same behaviour as production, where Vercel proxies /api to the backend - see vercel.json).
// Change DEV_API_TARGET if your backend does not run on port 5000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": { target: process.env.DEV_API_TARGET || "http://127.0.0.1:5000", changeOrigin: true } }
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // IMPORTANT: Three.js is deliberately NOT forced into a manual chunk. HeroScene is loaded with
        // React.lazy(), so Rollup already puts three / @react-three/* in their own async chunk that is
        // only downloaded on the Home page. Forcing a "three" group made Rollup hoist small shared helpers
        // into it, which turned the 800 KB chunk into a static dependency of EVERY page.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return "react";
          if (id.includes("node_modules/framer-motion") || id.includes("node_modules/motion-dom") || id.includes("node_modules/motion-utils")) return "motion";
          return undefined;
        }
      }
    }
  }
});

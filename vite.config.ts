import netlify from "@netlify/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// `npm run dev` runs `netlify dev`, which serves this Vite app together with the functions
// and the local database on http://localhost:8888. The Netlify plugin also lets plain
// `npx vite` emulate functions, redirects and Netlify Database.

/**
 * Writes dist/_redirects with the SPA fallback: paths without a static file load index.html,
 * which routes in the browser. Functions with a configured path (/auth/*, /api/*) are matched
 * first. It's written at build time only, never into public/, because netlify dev would also
 * apply it to Vite's module requests; Vite does its own SPA fallback in development.
 */
const spaFallback = (): Plugin => ({
  name: "spa-fallback-redirect",
  apply: "build",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "_redirects", source: "/*  /index.html  200\n" });
  },
});

export default defineConfig({
  plugins: [react(), netlify(), spaFallback()],
});

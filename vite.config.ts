import netlify from "@netlify/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `npm run dev` runs `netlify dev`, which serves this Vite app together with the functions
// and the local database on http://localhost:8888. The Netlify plugin also lets plain
// `npx vite` emulate functions, redirects and Netlify Database.
export default defineConfig({
  plugins: [react(), netlify()],
});

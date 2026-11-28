import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Fail instead of silently picking another port: the API only allows this exact origin.
    strictPort: true,
    proxy: {
      // The browser calls /api on THIS server (same origin), and Vite forwards it to the API.
      // Same origin means no CORS problems and cookies "just work" (needed from Stage 1).
      "/api": { target: "http://localhost:4000" },
    },
  },
});

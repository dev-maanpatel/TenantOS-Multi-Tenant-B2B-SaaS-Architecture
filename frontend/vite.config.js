import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    // Same-origin API calls keep the tenant subdomain in the Host header
    // (changeOrigin stays false on purpose) so the backend can resolve it.
    proxy: {
      "/api": { target: "http://localhost:5000", changeOrigin: false }
    }
  }
});

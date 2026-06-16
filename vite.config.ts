import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Screen/camera capture APIs (getDisplayMedia, getUserMedia) require a
// secure context. localhost counts as secure, so `vite dev` works directly.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});

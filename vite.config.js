import { defineConfig } from "vite";

// Tauri v2 expects a fixed dev port; the Rust side connects to it.
export default defineConfig({
  clearScreen: false,
  root: "src",
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
  },
  // Produce relative paths so the built index.html works under tauri://localhost
  base: "./",
  build: {
    target: "es2021",
    outDir: "../dist",
    emptyOutDir: true,
  },
});

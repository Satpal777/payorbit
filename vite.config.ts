import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: {
    license: { fileName: "third-party-licenses.md" },
    rolldownOptions: {
      output: mode === "demo" ? { codeSplitting: false } : undefined,
      onwarn(w, def) {
        if (w.code !== "MODULE_LEVEL_DIRECTIVE") def(w);
      },
    },
  },
}));

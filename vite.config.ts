import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      onwarn(w, def) {
        if (w.code !== "MODULE_LEVEL_DIRECTIVE") def(w);
      },
    },
  },
});

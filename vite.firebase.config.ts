import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/postcss";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "NEXT_PUBLIC_");
  if (mode !== "development")
    env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN = ""; // Never embed debug credentials in a release.
  return {
    plugins: [react()],
    css: { postcss: { plugins: [tailwindcss()] } },
    define: Object.fromEntries(
      Object.entries(env).map(([k, v]) => [
        `process.env.${k}`,
        JSON.stringify(v),
      ]),
    ),
    build: { outDir: "dist-firebase", emptyOutDir: true },
  };
});

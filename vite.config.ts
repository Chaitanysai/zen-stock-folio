import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { assertFirebaseConfig } from "./src/lib/config/firebaseConfig";

// https://vitejs.dev/config/


export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (Object.keys(env).length) throw new Error("V2: external configuration rejected");
  const local = command === "serve" && mode === "v2" && !isPreview;
  if (!local) assertFirebaseConfig({
    apiKey: env.VITE_FIREBASE_API_KEY,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    authProvider: env.VITE_AUTH_PROVIDER,
    dataProvider: env.VITE_DATA_PROVIDER,
  });

  return {
    define: local ? {
      "import.meta.env.VITE_FIREBASE_API_KEY": JSON.stringify("demo-local-only"),
      "import.meta.env.VITE_FIREBASE_PROJECT_ID": JSON.stringify("demo-zenfolio-v2"),
      "import.meta.env.VITE_FIREBASE_APP_ID": JSON.stringify("demo-zenfolio-v2-web"),
      "import.meta.env.VITE_FIREBASE_AUTH_DOMAIN": JSON.stringify("127.0.0.1"),
    } : {},
    server: {
      fs: { deny: ["**/.zf/**", "**/.env*", "**/.git/**", "**/local/**", "**/*.pem", "**/*.crt"] },
      headers: {
        "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws://127.0.0.1:5197 http://127.0.0.1:9099 http://127.0.0.1:8188; frame-src 'none'; form-action 'self'; base-uri 'none'; object-src 'none'",
        "X-DNS-Prefetch-Control": "off",
      },
      proxy: { "/api": "http://127.0.0.1:8789" },
      host: "127.0.0.1",
      port: 5197,
      strictPort: true,
      hmr: {
        overlay: false,
      },
    },
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    ssr: {
      noExternal: ["lightweight-charts"],
    },
    optimizeDeps: {
      include: ["lightweight-charts"],
    },
  };
});

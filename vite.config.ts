import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { assertFirebaseConfig } from "./src/lib/config/firebaseConfig";

// https://vitejs.dev/config/


export default defineConfig(({ mode, command, isPreview }) => {
  // Deliberately outside the auto-exposed VITE_ namespace. Never serialize a secret key.
  const cdnKey = process.env.LOGO_DEV_PUBLISHABLE_KEY ?? "";
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const local = mode === "v2";
  const client: Record<string, string> = {};
  if (local) {
    if (command !== "serve" || isPreview || Object.keys(env).length) {
      throw new Error("V2: external configuration rejected or invalid local review mode");
    }
    Object.assign(client, {
      VITE_FIREBASE_API_KEY: "demo-local-only",
      VITE_FIREBASE_PROJECT_ID: "demo-zenfolio-v2",
      VITE_FIREBASE_APP_ID: "demo-zenfolio-v2-web",
      VITE_FIREBASE_AUTH_DOMAIN: "127.0.0.1",
    });
  } else {
    // Legacy selectors are validation-only. The template's proxy target is server-only.
    const fields = [
      "VITE_FIREBASE_API_KEY", "VITE_FIREBASE_PROJECT_ID", "VITE_FIREBASE_APP_ID",
      "VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_STORAGE_BUCKET", "VITE_FIREBASE_MESSAGING_SENDER_ID",
    ];
    const allowed = new Set([...fields, "VITE_AUTH_PROVIDER", "VITE_DATA_PROVIDER", "VITE_API_PROXY_TARGET"]);
    if (Object.keys(env).some(key => !allowed.has(key))) throw new Error("Unsupported VITE_ setting");
    for (const [key, expected] of [["VITE_AUTH_PROVIDER", "firebase"], ["VITE_DATA_PROVIDER", "firestore"]]) {
      if (env[key]?.trim() && env[key].trim() !== expected) throw new Error("Invalid provider: " + key);
    }
    const projectId = env.VITE_FIREBASE_PROJECT_ID;
    const apiKey = env.VITE_FIREBASE_API_KEY;
    const appId = env.VITE_FIREBASE_APP_ID;
    assertFirebaseConfig({
      apiKey, projectId, appId,
      authProvider: env.VITE_AUTH_PROVIDER,
      dataProvider: env.VITE_DATA_PROVIDER,
    });
    if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) || projectId.startsWith("demo-")) {
      throw new Error("Invalid nonlocal VITE_FIREBASE_PROJECT_ID");
    }
    if (!/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey)) throw new Error("Invalid VITE_FIREBASE_API_KEY");
    const app = /^1:(\d+):web:[a-f0-9]+$/i.exec(appId);
    if (!app) throw new Error("Invalid VITE_FIREBASE_APP_ID");
    const sender = env.VITE_FIREBASE_MESSAGING_SENDER_ID;
    if (sender && sender !== app[1]) throw new Error("Conflicting VITE_FIREBASE_MESSAGING_SENDER_ID");
    const domain = env.VITE_FIREBASE_AUTH_DOMAIN;
    if (domain && (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
      || domain.endsWith(".localhost") || (domain.endsWith(".firebaseapp.com") && domain !== projectId + ".firebaseapp.com"))) {
      throw new Error("Invalid or conflicting VITE_FIREBASE_AUTH_DOMAIN");
    }
    const bucket = env.VITE_FIREBASE_STORAGE_BUCKET;
    if (bucket && (!/^[a-z0-9][a-z0-9._-]+[a-z0-9]$/.test(bucket)
      || [".appspot.com", ".firebasestorage.app"].some(suffix => bucket.endsWith(suffix) && bucket !== projectId + suffix))) {
      throw new Error("Invalid or conflicting VITE_FIREBASE_STORAGE_BUCKET");
    }
    for (const key of fields) if (env[key]) client[key] = env[key];
  }

  return {
    // Disable Vite's automatic prefix matching. Only exact validated keys are public.
    envPrefix: [],
    define: {
      ...Object.fromEntries(Object.entries(client).map(([key, value]) => ["import.meta.env." + key, JSON.stringify(value)])),
      __ZEN_LOGO_PUBLIC__: JSON.stringify(!local && /^pk_[A-Za-z0-9_-]+$/.test(cdnKey) ? cdnKey : ""),
    },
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

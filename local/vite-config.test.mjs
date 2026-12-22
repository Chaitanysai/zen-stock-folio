// Configuration only. No server, provider request, or bundle is started.
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfigFromFile, resolveConfig } from "vite";

const root = process.cwd();
const configFile = resolve(root, "vite.config.ts");
mkdirSync(".zf", { recursive: true });
const dir = mkdtempSync(resolve(".zf/vite-probe-"));
process.chdir(dir);
after(() => process.chdir(root));
beforeEach(() => {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith("VITE_") || key === "LOGO_DEV_PUBLISHABLE_KEY") delete process.env[key];
  }
});
const synthetic = {
  VITE_FIREBASE_API_KEY: "AIza" + "x".repeat(35),
  VITE_FIREBASE_PROJECT_ID: "example-stage",
  VITE_FIREBASE_APP_ID: "1:123456789:web:abcdef0123456789",
};
const probe = async (mode = "staging", vars = {}, isPreview = false) => {
  Object.assign(process.env, vars);
  const loaded = await loadConfigFromFile({ mode, command: "serve", isPreview }, configFile, dir, "silent");
  return loaded.config;
};
const value = (config, key) => JSON.parse(config.define["import.meta.env." + key]);

test("review pins the emulator identity and loopback network policy", async () => {
  const cfg = await probe("v2", { LOGO_DEV_PUBLISHABLE_KEY: "pk_fixture" });
  assert.equal(value(cfg, "VITE_FIREBASE_PROJECT_ID"), "demo-zenfolio-v2");
  assert.equal(value(cfg, "VITE_FIREBASE_AUTH_DOMAIN"), "127.0.0.1");
  assert.equal(cfg.server.proxy["/api"], "http://127.0.0.1:8789");
  const policy = cfg.server.headers["Content-Security-Policy"].split("connect-src ")[1].split(";")[0];
  assert.equal(policy, "'self' ws://127.0.0.1:5197 http://127.0.0.1:9099 http://127.0.0.1:8188");
  assert.equal(JSON.parse(cfg.define.__ZEN_LOGO_PUBLIC__), "");
  await assert.rejects(probe("v2", {}, true), /invalid local review/);
  await assert.rejects(probe("v2", synthetic), /external configuration/);
});

test("reads mode-specific settings and exposes only exact Firebase client keys", async () => {
  writeFileSync(".env.staging", "VITE_FIREBASE_PROJECT_ID=example-stage\n");
  writeFileSync(".env.production", "VITE_FIREBASE_PROJECT_ID=example-release\n");
  const { VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID } = synthetic;
  Object.assign(process.env, {
    VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID, VITE_AUTH_PROVIDER: "firebase",
    VITE_DATA_PROVIDER: "firestore", VITE_API_PROXY_TARGET: "http://localhost:3000",
    GROQ_API_KEY: "private-fixture", LOGO_DEV_PUBLISHABLE_KEY: "pk_fixture",
  });
  for (const [mode, expected] of [["staging","example-stage"],["production","example-release"]]) {
    const cfg = await resolveConfig({ mode, root: dir, configFile, logLevel: "silent" }, "serve");
    assert.equal(value(cfg, "VITE_FIREBASE_PROJECT_ID"), expected);
    assert.equal(JSON.parse(cfg.define.__ZEN_LOGO_PUBLIC__), "pk_fixture");
    assert.deepEqual(Object.keys(cfg.define).filter(k => k.startsWith("import.meta.env.")).sort(),
      Object.keys(synthetic).map(k => "import.meta.env." + k).sort());
    assert(!Object.keys(cfg.env).some(k => k.startsWith("VITE_")));
    assert(!JSON.stringify([cfg.env, cfg.define]).includes("private-fixture"));
  }
});

test("optional web fields match their project, invalid artwork key stays private", async () => {
  const vars = { ...synthetic, VITE_FIREBASE_MESSAGING_SENDER_ID: "123456789",
    VITE_FIREBASE_AUTH_DOMAIN: "example-stage.firebaseapp.com",
    VITE_FIREBASE_STORAGE_BUCKET: "example-stage.firebasestorage.app" };
  const cfg = await probe("validation", { ...vars, LOGO_DEV_PUBLISHABLE_KEY: "private-fixture" });
  for (const key of Object.keys(vars)) assert(value(cfg, key) === vars[key]);
  assert.equal(JSON.parse(cfg.define.__ZEN_LOGO_PUBLIC__), "");
});

for (const key of Object.keys(synthetic)) {
  test("requires " + key, async () => {
    await assert.rejects(probe("validation", { ...synthetic, [key]: "" }), new RegExp("Missing Firebase.*" + key));
  });
}
for (const [key, bad] of [
  ["VITE_FIREBASE_API_KEY", "invalid"], ["VITE_FIREBASE_APP_ID", "invalid"],
  ["VITE_FIREBASE_PROJECT_ID", "demo-zenfolio-v2"], ["VITE_FIREBASE_PROJECT_ID", "bad id"],
  ["VITE_FIREBASE_AUTH_DOMAIN", "127.0.0.1"], ["VITE_FIREBASE_AUTH_DOMAIN", "other.firebaseapp.com"],
  ["VITE_FIREBASE_STORAGE_BUCKET", "other.appspot.com"], ["VITE_FIREBASE_MESSAGING_SENDER_ID", "42"],
  ["VITE_AUTH_PROVIDER", "other"], ["VITE_DATA_PROVIDER", "other"],
  ["VITE_FIREBASE_APP_ID_SECRET", "private-fixture"], ["VITE_BROKER_TOKEN_KEY", "private-fixture"],
]) {
  test("rejects " + key + " case " + bad.length, async () => {
    await assert.rejects(probe("validation", { ...synthetic, [key]: bad }), error =>
      /Invalid|Conflicting|Unsupported/.test(error.message) && !error.message.includes(bad));
  });
}

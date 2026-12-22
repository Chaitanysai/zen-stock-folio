// Standalone integration worktree. No default Firebase project or production config.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../",import.meta.url));
const [suite, child] = process.argv.slice(2);
assert(["rules","migration"].includes(suite));
const rules = suite === "rules";
const host = "127.0.0.1";
const project = rules ? "demo-zenfolio-rules" : "demo-zenfolio-migration";
const run = (args,options) => {
  const result = spawnSync(process.execPath,args,{stdio:"inherit",windowsHide:true,...options});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error("Isolated "+suite+" command failed. Check Java, cached Firebase CLI 14.11.0, emulator JAR and loopback ports.");
};
if (!child) {
  const dir = resolve(root,".zf");
  mkdirSync(dir,{recursive:true});
  const cwd = mkdtempSync(join(dir,"7a-"+suite+"-"));
  const config = {
    firestore:{rules:resolve(root,"firestore.rules"),indexes:resolve(root,"firestore.indexes.json")},
    emulators:{auth:{host,port:9099},firestore:{host,port:8080},hub:{host,port:4400},
      ui:{enabled:false},singleProjectMode:false}
  };
  writeFileSync(join(cwd,"isolated.json"), JSON.stringify(config));
  const env = {...process.env,CI:"true",FIREBASE_CLI_DISABLE_USAGE:"true",TEMP:cwd,TMP:cwd,
    XDG_CONFIG_HOME:cwd,FIREBASE_EMULATORS_PATH:join(homedir(),".cache","firebase","emulators")};
  const cache = join(process.platform === "win32" ? join(homedir(),"AppData","Local","npm-cache") :
    process.env.npm_config_cache || join(homedir(),".npm"),"_npx");
  const installations = [join(root,"node_modules"),...(existsSync(cache) ?
    readdirSync(cache).map(id=>join(cache,id,"node_modules")) : [])];
  const cli = installations.map(dir=>join(dir,"firebase-tools")).find(dir=>{
    const manifest = join(dir,"package.json");
    return existsSync(manifest) && JSON.parse(readFileSync(manifest,"utf8")).version === "14.11.0";
  });
  assert(cli,"Install or cache firebase-tools@14.11.0 before running the emulator suites.");
  assert(existsSync(join(env.FIREBASE_EMULATORS_PATH,"cloud-firestore-emulator-v1.19.8.jar")), "Missing installed Firestore emulator v1.19.8");
  console.log("Isolated evidence:",cwd);
  run([join(cli,"lib/bin/firebase.js"),"emulators:exec","--project",project,"--config","isolated.json",
    "--only",rules?"firestore":"firestore,auth","node ../../local/test-emulators.mjs "+suite+" check"],{cwd,env});
} else {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,host+":8080","Expected isolated Firestore on port 8080");
  assert.equal(process.env.GCLOUD_PROJECT,project);
  if (!rules) assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,host+":9099");
  const hub = await fetch("http://127.0.0.1:4400/emulators",{redirect:"error"});
  assert(hub.ok && (await hub.json()).firestore?.port===8080,"Missing isolated emulator hub");
  const tests = rules ? ["src/lib/firestore.rules.test.ts"] :
    ["src/lib/migration/firestoreImport.emulator.test.ts","src/lib/migration/authImport.emulator.test.ts"];
  const report = resolve("results.json");
  run([join(root,"node_modules/vitest/vitest.mjs"),"run",...tests,"--maxWorkers=1",
    "--reporter=default","--reporter=json","--outputFile.json="+report],{cwd:root});
  const result = JSON.parse(readFileSync(report,"utf8"));
  assert.equal(result.numPassedTests,rules?22:4,"Required emulator inventory did not execute");
  assert.equal(result.numPendingTests,rules?0:1,"Unexpected skipped tests");
  if (!rules) assert(result.testResults.flatMap(t=>t.assertionResults).some(t=>
    t.status==="skipped" && t.title.includes("original password")), "Unexpected migration skip");
}

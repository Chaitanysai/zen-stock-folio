// Preservation manifest for Phase 10.3. Usage: node docs/audits/phase10.3/manifest.cjs start|compare
const fs = require("fs"), cp = require("child_process"), crypto = require("crypto");
const dir = "docs/audits/phase10.3/";
const git = (...args) => cp.execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 26 });
const sha = (file) => (fs.existsSync(file) ? crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex") : "absent");
const secret = /(^|\/)\.env|\.dev\.vars|credential.*json/i;
const list = () => git("ls-files", "--cached", "--others", "--exclude-standard", "-z").split("\0")
  .filter((file) => file && !file.startsWith(dir) && !secret.test(file)).sort();
const baseline = JSON.parse(fs.readFileSync("docs/audits/phase10/sha256.json", "utf8"));
const recovered = fs.readFileSync("docs/audits/phase10/recovered.txt", "utf8").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const base = new Map(baseline);
const state = () => ({
  capturedAt: new Date().toISOString(),
  branch: git("branch", "--show-current").trim(),
  head: git("rev-parse", "HEAD").trim(),
  staged: git("diff", "--cached", "--name-only").split("\n").filter(Boolean),
  recovered: { total: recovered.length, missing: recovered.filter((x) => !fs.existsSync(x)), changedSincePhase10: recovered.filter((x) => base.has(x) && sha(x) !== base.get(x)) },
  baseline: { total: baseline.length, missing: baseline.filter(([x]) => !fs.existsSync(x)).map(([x]) => x), changedSincePhase10: baseline.filter(([x, h]) => sha(x) !== h).map(([x]) => x) },
  historicalExclusionManifestPresent: fs.existsSync(".zf/8a-vite-final-approved.json"),
  hashes: Object.fromEntries(list().map((file) => [file, sha(file)])),
});
const mode = process.argv[2];
const start = dir + "starting-state.json";
if (mode === "start") {
  if (fs.existsSync(start)) throw new Error("starting state already recorded");
  fs.writeFileSync(start, JSON.stringify(state(), null, 1));
  fs.writeFileSync(dir + "starting-git-status.txt", git("status", "--porcelain", "-uall"));
}
const now = mode === "start" ? JSON.parse(fs.readFileSync(start, "utf8")) : state();
const summary = { ...now, hashes: Object.keys(now.hashes).length };
if (mode === "compare") {
  const before = JSON.parse(fs.readFileSync(start, "utf8"));
  const keys = new Set([...Object.keys(before.hashes), ...Object.keys(now.hashes)]);
  const changes = { added: [], modified: [], removed: [] };
  for (const key of [...keys].sort()) {
    const a = before.hashes[key], b = now.hashes[key];
    if (a === b) continue;
    (a === undefined ? changes.added : b === undefined || b === "absent" ? changes.removed : changes.modified).push(key);
  }
  summary.sinceStart = changes;
  summary.unchangedSinceStart = [...keys].filter((key) => before.hashes[key] === now.hashes[key]).length;
  summary.historicalAuditFilesChanged = [...changes.modified, ...changes.removed].filter((x) => x.startsWith("docs/audits/"));
}
console.log(JSON.stringify(summary, null, 1));

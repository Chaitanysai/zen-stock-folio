"""Run from the worktree root after evidence assembly. No Git writes."""
from pathlib import Path
from hashlib import file_digest
from subprocess import check_output
import json
root=Path("docs/audits/phase10.9d")
def git(*args):
    return check_output(["git","--no-optional-locks",*args]).decode().splitlines()
def sha(p):
    with Path(p).open("rb") as stream:
        return file_digest(stream,"sha256").hexdigest()
def write(name,item):
    (root/name).write_text(json.dumps(item,indent=2)+"\n",encoding="utf-8")
before=json.loads((root/"starting-state.json").read_text())
branch=git("branch","--show-current")[0]
head=git("rev-parse","HEAD")[0]
staged=git("diff","--cached","--name-only")
assert branch==before["branch"] and head==before["head"] and not staged
old=before["hashes"]
paths=set(git("-c","core.quotePath=false","ls-files","--cached","--others","--exclude-standard"))
paths.update(p.as_posix() for p in Path("docs/audits").glob("phase10*/**/*"))
paths.update(old)
manifest=root/"changed-path-manifest.json"
paths.discard(manifest.as_posix())
after={p:sha(p) for p in sorted(paths) if Path(p).is_file() and (p.endswith(".example") or not Path(p).name.startswith((".env",".dev.vars")))}
missing=set(old)-set(after)
assert not missing,len(missing)
changed={p:{"before":old.get(p),"after":v} for p,v in after.items() if old.get(p)!=v}
source=[p for p in changed if p.startswith("src/")]
outside=[p for p in changed if p not in source and not p.startswith(("docs/audits/phase10.9d/","openspec/changes/phase109d-broker-statement-remediation/"))]
print("changed source",source,"unexpected",outside[:5])
assert not outside
preserve={"method":"Rehash of entry inventory plus Git paths and prior audit files. Includes ignored phase logs. Excludes secrets and ignored build caches.","branch":branch,"head":head,"staged":staged,"beforeFiles":len(old),"missing":sorted(missing),"recovered":before["recovered"],"baseline":before["baseline"],"priorEvidenceChanged":False,"unrelatedChanges":outside,"archiveException":before["externalException"],"source":source,"statusBefore":"starting-state.json","statusAfter":"changed-path-manifest.json"}
write("repository-preservation.json",preserve)
p=(root/"repository-preservation.json").as_posix()
changed[p]={"before":None,"after":sha(p)}
changed[manifest.as_posix()]={"before":None,"after":None,"reason":"Self-reference. Compute final digest externally."}
write(manifest.name,{"paths":changed})
write(manifest.name,{"paths":changed,"status":git("status","--porcelain","-uall")})
print("hashes",len(old),"changes",len(changed),"manifest",sha(manifest))

import os, json, subprocess, hashlib
from pathlib import Path as P
D=P('docs/audits/phase10.9d')
E=P('docs/audits/phase10.9e')
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def sha(p):
 with P(p).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def git(*a):return subprocess.check_output(['git','--no-optional-locks',*a]).decode().splitlines()
base=load(D/'starting-state.json')
m=load(D/'changed-path-manifest.json')
paths=dict(base['hashes'])
assert sha(D/'changed-path-manifest.json')=='b1ce49e392451f92661674b204293e251167624c5b8be8e9fe15c916546f031f'
for p,item in m['paths'].items():
 assert paths.get(p)==item['before']
 paths[p]=item['after'] or sha(D/'changed-path-manifest.json')
bad=[p for p,h in paths.items() if not P(p).is_file() or sha(p)!=h]
status=git('status','--porcelain','-uall')
diff=set(s for s in status if 'docs/audits/phase10.9e/' not in s)^set(m['status'])
print(len(paths),len(bad),bad[:4],len(diff),list(diff)[:4])
assert not bad and not diff and not git('diff','--cached','--name-only')
assert git('branch','--show-current')==['release/zenfolio-c2'] and git('rev-parse','HEAD')==['d884a58729435e906b24c9399b264dc665ff2c46']
hashes={k:sha(os.environ[k+'_BOOK']) for k in ['GROWW','ZERODHA']}
assert list(hashes.values())==['e9369c82cbab3bea175495cb15256aa1d6b2e8fde161b6a92156e59158875fce','ea4734bf7733056b21fa67281faf345a79bad5d9d356d1cf411160271cbdbad8']
for item in load(D.parent/'phase10.9c/sanitized-fixture-inventory.json')['fixtures']:
 assert sha(P(os.environ['ZF_FIXTURES'])/item['file'])==item['sha256']
 hashes[item['fixtureId']]=item['sha256']
assert all(P(p).is_file() for p in (D.parent/'phase10/recovered.txt').read_text(encoding='utf-8-sig').splitlines())
assert all(P(p).is_file() for p,h in load(D.parent/'phase10/sha256.json'))
print('Verified inputs and repository')
E.mkdir(exist_ok=True)
(E/('end.json' if (E/'entry.json').exists() else 'entry.json')).write_text(json.dumps(dict(branch=base['branch'],head=base['head'],staged=[],status=status,checked=len(paths),drift=bad,inputs=hashes),indent=2))

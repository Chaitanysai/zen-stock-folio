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
hashes={k:sha(os.environ[k+'_BOOK']) for k in ['GROWW','ZERODHA']}
assert list(hashes.values())==['e9369c82cbab3bea175495cb15256aa1d6b2e8fde161b6a92156e59158875fce','ea4734bf7733056b21fa67281faf345a79bad5d9d356d1cf411160271cbdbad8']
for item in load(D.parent/'phase10.9c/sanitized-fixture-inventory.json')['fixtures']:
 assert sha(P(os.environ['ZF_FIXTURES'])/item['file'])==item['sha256']
 hashes[item['fixtureId']]=item['sha256']
assert all(P(p).is_file() for p in (D.parent/'phase10/recovered.txt').read_text(encoding='utf-8-sig').splitlines())
assert all(P(p).is_file() for p,h in load(D.parent/'phase10/sha256.json'))

T=P(__file__).resolve().parent.relative_to(P.cwd())
start=load(T/'starting-state.json')
paths.update(start['priorEvidence'])
assert hashes==start['inputs']
sources=start['sourceAndTests']
assert all(paths.get(p)==h for p,h in sources.items())
paths.update(sources)
actual={p:sha(p) for p in paths}
delta={p:{'before':h,'after':actual[p]} for p,h in paths.items() if h!=actual[p]}
assert set(delta)==set(sources)-{'src/lib/statementImport.test.ts'},list(delta)
status=git('status','--porcelain','-uall')
drift=[s for s in set(status)^set(start['status']) if not s[3:].startswith(T.as_posix()+'/') and s[3:] not in delta]
assert not drift,drift[:4]
assert git('branch','--show-current')==[start['branch']]==['release/zenfolio-c2']
assert git('rev-parse','HEAD')==[start['head']]==['d884a58729435e906b24c9399b264dc665ff2c46']
assert not git('diff','--cached','--name-only') and not start['staged']
def save(name,obj):(T/name).write_text(json.dumps(obj,indent=2)+'\n',encoding='utf8')
print('Verified',len(paths),len(delta),len(status))
if __name__=='__main__' and 'final' in __import__('sys').argv:
 save('repository-preservation.json',dict(branch=start['branch'],head=start['head'],staged=[],unexpected=drift,inputsBefore=start['inputs'],inputsAfter=hashes,priorEvidenceChecked=len(start['priorEvidence']),baselinePathsIncludingNewHeader=len(paths),unchanged=len(paths)-len(delta),changedSources=list(delta),status=status,method='SHA256 from 10.9D checkpoint and manifest, 10.9E and Stage 1 snapshots, source checkpoint, porcelain -uall delta and recovered inventories. Excludes unrelated ignored caches and build output.'))
 name='changed-path-manifest.json'
 for f in sorted(T.iterdir()):
  if f.is_file() and f.name!=name:
   if f.suffix=='.json':load(f)
   delta[f.as_posix()]=dict(before=None,after=sha(f))
 delta[(T/name).as_posix()]=dict(before=None,after=None)
 save(name,dict(algorithm='SHA256',scope='From Stage 2 entry including initial checkpoint and authorization pause. Audit paths include ignored logs. Only self digest omitted, supplied separately.',paths=delta))
 print(len(delta),sha(T/name))

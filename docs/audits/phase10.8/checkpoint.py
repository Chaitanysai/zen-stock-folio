from pathlib import Path as P
import json,subprocess,hashlib,re,zipfile,datetime
d=P('docs/audits/phase10.8')
a=d.parent/'phase10.7'
load=lambda p:json.loads(p.read_bytes())
git=lambda *args: subprocess.check_output(['git',*args]).decode().splitlines()
sha=lambda p:hashlib.sha256(P(p).read_bytes()).hexdigest()
st=load(a/'starting-state.json')
end=load(a/'repository-preservation.json')
paths=set(git('ls-files','--cached','--others','--exclude-standard')+[p.as_posix() for p in d.parent.glob('phase10*/**/*')])
files={p:sha(p) for p in sorted(paths) if not p.startswith(d.as_posix()+'/') and not re.search(r'(^|/)\.env|\.dev\.vars|credential.*json',p,re.I) and P(p).is_file()}
changes=end['changedFromStartingState']
assert len(changes)==39 and all(st['hashes'][x['path']]==x['before'] for x in changes)
expected={**st['hashes'],**{x['path']:x['after'] for x in changes}}
older=load(d.parent/'phase10.6/entry.json')
for p,h in older['hashes'].items():
 expected.setdefault(p,h)
for p in ['.dev.vars.example','.env.example']:files[p]=sha(p)
status=git('status','--porcelain','-uall')
state=dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),branch=git('branch','--show-current')[0],head=git('rev-parse','HEAD')[0],staged=git('diff','--cached','--name-only'),hashes=files,status=status)
bad=[p for p,v in expected.items() if files.get(p)!=v]
extra=[p for p in files if p not in expected]
print('status',len(status),'actual',len(files),'expected',len(expected),'drift',bad[:8],'extra',extra[:6])
unexpected=[p for p in extra if not p.startswith(('docs/audits/phase10.','openspec/changes/phase107-transaction-ingestion/')) and p not in end['newSourceFiles']]
print('unexpected',unexpected[:12],'extra',len(extra),'bad',len(bad))
assert not bad and not unexpected
assert state['head']==st['head']==end['head'] and state['branch']==st['branch']==end['branch'] and not state['staged']
assert len([s for s in git('status','--porcelain') if 'phase10.8/' not in s])==end['gitStatusCount']
for name,n,items in [('recovered',220,(d.parent/'phase10/recovered.txt').read_text().splitlines()),('baseline',2127,[p for p,h in load(d.parent/'phase10/sha256.json')])]:
 assert len(items)==n and all(P(p).is_file() for p in items)
 state[name]=n
state['archives']={}
for name,h in older['archives'].items():
 p=P('C:/Users/chait/AppData/Local/Temp/zf103.zip') if name=='zf103.zip' else d.parent/name.split('-')[0]/name
 assert sha(p)==h and zipfile.ZipFile(p).testzip() is None
 state['archives'][name]=h
state['phase107']=changes
if d.exists():
 old=load(d/'entry.json')
 assert old['hashes']==files
 state['changesOutsideAudit']=[]
 state['auditFiles']=sorted(p.relative_to(d).as_posix() for p in d.rglob('*') if p.is_file())
 state['historical164Available']=P('.zf/8a-vite-final-approved.json').exists()
 (d/'repository-preservation.json').write_text(json.dumps(state,indent=1))
else:
 d.mkdir()
 (d/'entry.json').write_text(json.dumps(state,indent=1))
print('verified',len(state['archives']),len(state['phase107']))
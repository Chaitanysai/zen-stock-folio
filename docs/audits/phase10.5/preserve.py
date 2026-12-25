from pathlib import Path as P
import subprocess,json,hashlib,re
git=lambda *a: subprocess.check_output(['git',*a]).decode().splitlines()
sha=lambda p: hashlib.sha256(P(p).read_bytes()).hexdigest()
d=P('docs/audits/phase10.5')
start=json.loads((d/'starting-state.json').read_bytes())
status=git('status','--porcelain','-uall')
before=start['hashes']
files=set(git('ls-files','--cached','--others','--exclude-standard')+[p.as_posix() for p in P('docs/audits').glob('phase10*/**/*')])
after={p:sha(p) for p in sorted(files) if not re.search(r'(^|/)\.env|\.dev\.vars|credential.*json',p,re.I) and P(p).is_file()}
modified={p:[h,after[p]] for p,h in before.items() if p in after and h!=after[p]}
added=sorted(set(after)-set(before))
removed=sorted(set(before)-set(after))
print('modified',list(modified),'added',len(added),'removed',removed[:4])
assert not removed
assert all(p.startswith(('docs/audits/phase10.5/','openspec/changes/phase105-financial-reconciliation/')) for p in added)
assert set(modified)=={'src/pages/Index.tsx','src/lib/portfolio/positions.ts','src/lib/portfolio/positions.test.ts','src/components/dashboard/PnlCharts.tsx','src/components/dashboard/PnlCharts.test.tsx','src/components/ExportPortfolio.tsx','src/components/ExportPortfolio.test.tsx'}
branch=git('branch','--show-current')[0]
head=git('rev-parse','HEAD')[0]
staged=git('diff','--cached','--name-only')
assert branch==start['branch'] and head==start['head'] and not staged
assert set(start['status']).issubset(status)
recovered=P('docs/audits/phase10/recovered.txt').read_text().splitlines()
baseline=[p for p,h in json.loads(P('docs/audits/phase10/sha256.json').read_bytes())]
assert len(recovered)==220 and len(baseline)==2127 and all(P(p).exists() for p in recovered+baseline)
audits={n:sum(p.startswith('docs/audits/phase'+n+'/') for p in before) for n in ('10','10.1','10.2','10.3','10.4')}
assert not P('.zf/8a-vite-final-approved.json').exists()
archives={name:sha(path) for name,path in [('zf103.zip','C:/Users/chait/AppData/Local/Temp/zf103.zip'),('phase10.3-evidence.zip','docs/audits/phase10.3/phase10.3-evidence.zip'),('phase10.4-evidence.zip','docs/audits/phase10.4/phase10.4-evidence.zip')]}
assert all(start['archives'][n][0]==h for n,h in archives.items())
print('unchanged audit files',audits,'status',len(status))
out=dict(branch=branch,head=head,staged=staged,recovered=220,baseline=2127,missing=[],historical164='Unavailable, not reconstructed',archives=archives,priorAuditFilesUnchanged=audits,modified=modified,removed=removed,added=added,unchanged=len(before)-len(modified),startingPaths=len(before),initialStatusRetained=True,status=status,scope='Git-visible paths plus ignored phase audit files, excluding environment and credential paths. Ignored build and emulator scratch directories outside audits excluded. This inventory lists itself without a recursive hash.',newHashes={p:after[p] for p in added if p!='docs/audits/phase10.5/repository-preservation.json'})
(d/'repository-preservation.json').write_text(json.dumps(out,indent=2),encoding='utf8')
from pathlib import Path as P
import json,hashlib,re,subprocess
d=P(__file__).resolve().parent
def load(f):return json.loads((d/(f+'.json')).read_bytes())
def save(name,x):(d/(name+'.json')).write_text(json.dumps(x,indent=1,ensure_ascii=False),encoding='utf8')
def lines(f):return (d/f).read_text(encoding='utf8').splitlines()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
b=load('browser/runtime')
r=b['results']
assert len(r)==210 and len({(x['theme'],x['width'],x['id']) for x in r})==210
assert all(x['id']==x['section'] and (x['theme']=='dark')==x['dark'] for x in r)
compare=[]
for x in load('geometry/results')['results']:
 y=next(t for t in load('../../screenshots/phase92/final/results')['results'] if t['name']==x['name'])
 compare.append(dict(name=x['name'],rowHeight=x.get('rowHeight'),identicalSurfaceArrays=y['surfaces']==x['surfaces'],different=[{'baseline':a,'current':c} for a,c in zip(y['surfaces'],x['surfaces']) if a!=c]))
accents={}
for theme in ['light','dark']:
 vals=[x for x in b['accents'] if x['theme']==theme]
 accents[theme]={'names':[x['name'] for x in vals],'distinctPrimary':len(set(x['primary'] for x in vals)),'semanticsUnchanged':all(len(set(x[k] for x in vals))==1 for k in ['profit','loss','warning','openBorder'])}
save('browser-verification',dict(matrix='browser/runtime.json',visits=len(r),themes=['light','dark'],widths=sorted(set(x['width'] for x in r if x['zoom']==1)),zoom200=sum(x['zoom']==2 and x['dpr']==2 and x['width']==720 for x in r),destinations=sorted(set(x['id'] for x in r)),accents=accents,geometry=compare,baseline='docs/screenshots/phase92/final/results.json',geometryImports=[l for l in lines('geometry.log') if l.startswith('phase9 import')],exceptions=b['errors'],blocked=b['blocked'],warnings=b['warningGroups'],disabledResponses=b['failures'],importChecks=b['importChecks'],ledgerRuns={name:load(name+'/results') for name in ['supplied','independent','challenge','opening-first','sale-first']}))
save('accessibility-verification',dict(keyboardDestinationFocus=len(r),tabMoved=b['tabMoved'],refreshAnimationUnderReducedMotion=b['refreshAnim'],focus=b['focusChecks'],simulations=b['cvdChecks'],counts={key:sum(bool(x[key]) for x in r) for key in ['page','main','clipped','small','missingTokens']},scope='Playwright Chromium simulation. Scrollers checked via pseudo-element outlines. No physical-device, full assistive technology, comprehensive contrast or motion certification.'))
legacy={}
for n in ['c2-production-integration','fno-direction-costs','phase6a-integrity','phase7a-remediation','zf005-design-governance','zf007b-shell']:
 p=P('openspec/changes')/n
 text=(p/'tasks.md').read_text(encoding='utf8')
 specs=list(p.glob('specs/**/*.md'))
 assert not specs
 legacy[n]={'proposal':(p/'proposal.md').read_text(encoding='utf8').splitlines()[0],'currentFiles':[x.name for x in p.iterdir()],'sha256':{x.name:sha(x) for x in p.glob('*.md')},'checked':text.lower().count('[x]'),'outstanding':text.count('[ ]'),'deltaFiles':[],'priorEvidence':load('../phase10.4/openspec-verification')['changes'][n]['status'],'availableRefs':subprocess.check_output(['git','log','--all','--format=%h','--',p.as_posix()]).decode().splitlines()}
save('openspec-verification',dict(command='openspec validate --all --strict --no-interactive',exit=1,passed=5,failed=6,individual={'name':'phase105-financial-reconciliation','exit':0,'log':'proposal.log'},legacy=legacy,gate='FAIL',owner='No delta files found under those names in current folders or accessible spec.md history. Identify authenticated original requirements or authorize separate retrospective review for each. No waiver or historical rewrite.'))
a=load('security-probe')
assert a['count']==100 and not a['dropped'] and not a['leaks']
assert {k for k,v in a['workbook'].items() if v['ok']}=={'clean','ratio100','emptyPlusData','atCap'}
def tests(regex):
 return {x['name'].replace('\\','/').split('/')[-1]:len(x['assertionResults']) for x in suite['testResults'] if re.search(regex,x['name'],re.I)}
suite=load('integrated')
assert (suite['numPassedTests'],suite['numFailedTests'])==(1978,0)
skipped={x['name'].replace('\\','/').split('/')[-1]:sum(t['status']=='skipped' for t in x['assertionResults']) for x in suite['testResults'] if any(t['status']=='skipped' for t in x['assertionResults'])}
warnings=lines('integrated.log')
save('security-verification',dict(production=load('npm-runtime')['metadata']['vulnerabilities'],full=load('npm-audit-fresh')['metadata']['vulnerabilities'],path=lines('dependency-paths.log'),evaluation='Development-only typography 0.5.20 nests selector parser 6.0.10. Tailwind CSS 3.4.17 and postcss-nested use 6.1.6. No typography registration or direct application import found. No matching package names found in the synthetic output. This is local evidence, not proof of external clearance.',regressions=a,rendered=b['importChecks'],limits='Metadata boundary cases are not a general ZIP safety certification. X01 and X02 outstanding.'))
save('engineering-verification',dict(commands={
 'node node_modules/vitest/vitest.mjs run src/lib/portfolio/positions.test.ts --no-cache':[0,'focused.log',33],
 'node node_modules/vitest/vitest.mjs run --no-cache --maxWorkers=3 --reporter=verbose --reporter=json "--outputFile.json=$d/integrated.json"':[0,'integrated.log'],
 'node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit':[0,'app.log'],
 'node node_modules/typescript/bin/tsc -p tsconfig.functions.json --noEmit':[0,'functions.log'],
 'npm.cmd run lint':[0,'lint.log'],
 'node local/test-emulators.mjs rules':[0,'rules.log',22],
 'node local/test-emulators.mjs migration':[0,'migration.log',4],
 'node --test local/vite-config.test.mjs':[0,'vite.log',18],
 'node "$d/build.mjs"':[0,'build.log'],
 'npm.cmd audit --json':[1,'npm-audit-fresh.json'],
 'npm.cmd audit --omit=dev --json':[0,'npm-runtime.json'],
 'npm.cmd ls @tailwindcss/typography postcss-selector-parser --all':[0,'dependency-paths.log'],
 'openspec validate --all --strict --no-interactive':[1,'strict.log'],
 'openspec validate phase105-financial-reconciliation --strict --no-interactive':[0,'proposal.log'],
 'node $d/run.cjs challenge':[0,'properties.log'],'node $d/run.cjs security':[0,'security.log'],'node $d/run.cjs order':[0,'order.log'],
 'node "$d/auth-control.cjs" $cli':[0,'auth-control.json'],
 'python readback.py (from root via absolute script path)':[0,'readback.log']},
 location='d = absolute docs/audits/phase10.6. TypeScript, Vitest, emulators, Vite tests, build and browser use the byte-checked scratch tree with installed dependencies. Other commands run at repository root. cli = cached firebase-tools 14.11.0 directory. See report for browser commands.',
 integrated=dict(passed=1978,failed=0,skipped=skipped,filesPassed=169,filesSkipped=3,selectedFiles=tests(r'positions.test|csvImport.test|statementImport.test|workbookGuard.test|pnlCharts.test|merge.test|groww.test|zerodha.test|fno.test|ExportPortfolio.test|valuation.test')),
 distinctVitestPassed=2004,distinctSkipped=1,additional='Rules 22/22. Migration 4/5, original password test explicitly skipped. Vite 18/18. No rerun or standalone probe added to Vitest totals.',
 warnings=dict(act=sum(l.startswith('Warning: An update') for l in warnings),dialog=sum(l.startswith('Warning: Missing') for l in warnings),emulators=[l for f in ['migration.log','rules.log'] for l in lines(f) if l.startswith('!') or 'Warning:' in l],build=[l for l in lines('build.log') if 'cannot interpret' in l or l.startswith('(!)')],browser=b['warningGroups']),build='Synthetic output .zf/p106-build-16840 in scratch only. MarketCalendarQa absent by filename/content scan. No deployment.',
 retries=['First browser startup failed on local worker network loss under the sandbox. Standard temporary path worked.','Initial isolated auth control used strict single-project mode and failed at a second namespace. Final uses the migration runner multi-project mode.','See harness-calibration.json and challenge-final.log for superseded generator mistakes.']))


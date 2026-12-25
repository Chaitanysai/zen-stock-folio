import json,re
from pathlib import Path
from decimal import Decimal as D
t=Path(__file__).parent
def read(n):return json.loads((t/(n+'.json')).read_text(encoding='utf-8-sig'))
def save(n,**v):(t/(n+'.json')).write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
p=read('probes')
g=p['genuine']
o=read('oracle')
assert o==read('../phase10.9e/oracle')
n=p['negative']
ui={r['test']:r for r in read('negative-dialog')}
for k,a in g.items():
 ref=o[k]
 for f in ['cost','value','gross','unrealized','charges']:
  assert D(str(a[f]))==D(ref['reported' if f=='charges' and k=='zerodha' else f])
 assert not a['errors'] and not a['pending']
 save(k+'-verification',source='Original workbook XML Decimal calculation identical to 10.9E oracle',reference=ref,measured=a,comparison='Cost, value, gross, unrealized, reported charges equal',coverage='Groww 368 trade rows, 140 scrip groups, rights excluded, 18 retained unmapped sales' if k=='groww' else '41 aggregate rows yield 40 closed components and two balances. Fees differ by 0.0001, adjustments separate, no execution dates inferred.')
assert g['groww']['matched']==140 and g['groww']['qty']==144 and g['zerodha']['qty']==202
dl=read('downloads')
for r in dl['downloads']:
 assert (r['growwMatches'],r['zerodhaMatches'],r['historical'],r['fabricatedZDates'])==(366,40,18,0)
 assert D(r['units'])==D(r['closed'])+D(r['effective'])+D(r['unresolved'])==19669
 assert D(r['reported'])==D(r['realized'])==D('-1621.16')
 assert D(r['unrealized'])==D('-22533.12')
x=read('export-verification')
assert len(dl['downloads'])==len(x['reviewDownloads'])==4
for r in x['reviewDownloads']:
 assert (r['qty'],r['reviewQty'],r['cost'],r['value'],r['gross'])==(202,144,80219.74,65076.7,-1621.16)
save('financial-reconciliation',currency='INR',original=g,combined=dict(gross='17546.97 - 19168.13 = -1621.16',cost='21951.36 + 80219.74 = 102171.10',value='14561.28 + 65076.70 = 79637.98',unrealized='79637.98 - 102171.10 = -22533.12',quantity='144 + 122 + 80 = 346',conservation='19669 = 19323 closed + 346 counted + 0 unresolved',net='Groww 17546.97 - 12104.17 = 5442.80. Zerodha -19168.13 - 2384.1786 = -21552.3086 before separate adjustments.'),missingDetail=dict(confirmedExecutionDerived=0,confirmedBrokerAggregate=202,unresolvedSummary=144,reportedMarketIncludingUnresolved=79637.98,excludedReportedMarket=14561.28,excludedReportedCost=21951.36,actualAcquisition='Unknown. Missing supporting detail, summary only.',readback=x['reviewDownloads']),decimalReadback=dl)
defects=[
 ('E01','Removing open detail lost 144 units','Retain a flagged summary and exclude its financial basis'),
 ('E02','A unit buy price increased by INR 1 admitted a 144 discrepancy','Reject affected gross mismatch or quarantine inconsistent balance'),
 ('E03','Identity aliases selected by order','Reject duplicate canonical identities and retain distinct fields'),
 ('E04','Sale and Sell could route differently','Equivalent alias mapping, block ambiguous legs')]
save('defect-register',scope='Engineering retests of prior findings, acceptance pending',cases=[dict(id=i,prior=a,correction=b,retest='pass') for i,a,b in defects])
save('header-schema-verification',cases=p['headers'],layout=p['layout'],order=p['headerOrder'],policy='Shared normalization in headerSchema.ts. Nonfinancial Note and Notes may repeat. Same financial field twice fails before mapping.')
save('e01-opening-position-verification',original=g['groww'],variants={k:v for k,v in n.items() if k!='pricePlusOne'},dialog=ui['omitTrade'],downloads=x['reviewDownloads'],explanation='Original sheet row 149, condensed browser test row 143. Active is a storage compatibility flag. summary-open-unresolved, costKnown false and excluded issue prevent valuation. Internal zero placeholders do not establish acquisition cost or price.')
assert n['pricePlusOne']['errors'] and not ui['alterPrice']['stored']
save('e02-price-consistency-verification',original=g['groww'],preImplementation=dict(tradeRows=368,maxAbsoluteResidual=1.4551915228366852e-11,openCrossSheetDifferences=0,method='Maximum absolute difference between quantity times unit price and gross buy, sale or closing amount over sanitized Trade Level rows.'),comparisons=['INR gross legs before presentation rounding, inclusive 0.011 with machine precision guard. Buy, sale and mark times units against corresponding values. Sale minus purchase vs realized and mark value minus purchase vs unrealized when available.','One matching open control and detail, equal units and mark, average buy within 0.005 inclusive, cost, market and unrealized within 0.011. Rounded aggregate sale averages are not transaction prices.','Charges remain separate and deducted only for net. No gross to net price comparison.'],plusOne=n['pricePlusOne'],dialog=ui['alterPrice'],boundaryTests='statement109d.test.ts E02')
save('e03-identity-verification',dialog=ui['identity'],duplicate=ui['punctuation'],ordering=p['headerOrder'],note='Order probe fixes cells at 10 and 11 while swapping labels. Trade ID follows its own label. Execution, order, transaction and reference have distinct meanings.',replay=p['identity'],properties=read('transaction-identity-verification'))
save('e04-sale-alias-verification',pairedCollisions=[ui['sale'],ui['sell']],template=ui['validTemplate'],lifecycle=p['status'],validAliases='See E04 in statement109d.test.ts and csvImport.test.ts for single aliases, ambiguous legs and sale quantities.')
save('protected-regression-results',reference='../phase10.9f/protected-regression-matrix.json',passed={'R109C-01':p['routing'],'R109C-02':g['zerodha'],'R109C-04':dl['downloads'][0],'R109C-06':o['groww']['rights'],'F108-03':p['status'],'F108-05':p['identity']},tests='focused-final.log and integrated.log')
save('adversarial-test-results',changes=n,dialog=ui,permutations=p['permutations'],properties=read('property-test-results'),conflicts=x['conflictChecks'])
b=read('browser-verification')
assert len(b['results'])==20 and len(b['reviewViews'])==4 and not b['issues']
save('accessibility-verification',coverage='Automated geometry, heading presence, visible button label heuristic, accessible inspector trigger and Escape dismissal. No screen reader, contrast certification or pixel comparison.',views=[{k:r[k] for k in ['section','theme','zoom','dpr','headings','unnamedButtons','overflow','mainOverflow','gutterDelta']} for r in b['results']],inspector=b['reviewViews'])
runs=[]
for line in (t/'commands.tsv').read_text(encoding='utf-8-sig').splitlines():
 name,code,cmd=line.split('\t',2)
 log=(t/(name+'.log')).read_text(encoding='utf8',errors='replace')
 runs.append(dict(name=name,exit=int(code),command=cmd,counts=re.findall(r'^\s*(Test Files .+|Tests  .+)$',log,re.M)))
runs.extend([dict(name='audit-online',exit=1,command='npm.cmd audit --json'),dict(name='oracle',exit=0,command='python docs/audits/phase10.9f-stage2/oracle.py')])
save('engineering-verification',runs=runs,integrated=dict(passed=2093,skipped=27,failed=0),focused=dict(passed=174,skipped=0,failed=0),limitations=['Initial schema filter selected nothing, superseded by headers and full focused suite.','Initial ESLint unnecessary regex escape removed, lint-final passed. Integrated run started before equivalent regex cleanup.','First browser check required inline quantity at compact width. Second selector matched historical rows too. Final check opens the excluded row inspector at both zooms.','Production configuration absent, synthetic build passed with annotation, mixed import and large chunk warnings.','Registry access initially failed. Online audit returned two moderate findings in @tailwindcss/typography and postcss-selector-parser. No upgrades.'])
old=read('remaining-blockers')
save('remaining-blockers',priorPause=old.get('priorPause',old),resolution='Owner authorized narrow model, positions and export changes. Prior pause superseded.',financial=['Missing-detail scenario still needs acquisition evidence for 144 units.','Zerodha fee rounding difference 0.0001 and separate adjustment -1113.8782 remain as reported. Execution chronology unavailable.','Rights error cell excluded. Historical unmapped sales retained.'],engineering=['Missing standard build configuration','Two moderate dependency findings','27 skipped tests','Independent review pending, no Stage 3 performed'])
print('Evidence comparisons passed')

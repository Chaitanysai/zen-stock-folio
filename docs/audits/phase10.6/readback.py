from pathlib import Path as P
import json,csv,zipfile,xml.etree.ElementTree as ET,hashlib,re
d=P('docs/audits/phase10.6')
read=lambda file:json.loads((d/(file+'.json')).read_bytes())
def save(name,obj):(d/(name+'.json')).write_text(json.dumps(obj,indent=1,ensure_ascii=False),encoding='utf8')
def records(grid):
 return [dict(zip(grid[0],r)) for r in grid[1:] if r and r[0]]
def xmlsheet(book,n):
 tree=ET.fromstring(book.read('xl/worksheets/sheet%d.xml'%n))
 grid=[]
 for row in tree.findall('.//{*}row'):
  cells={}
  for c in row.findall('{*}c'):
   k=0
   for letter in re.match('[A-Z]+',c.get('r'))[0]: k=k*26+ord(letter)-64
   assert c.get('t')!='s' and c.find('{*}f') is None
   cells[k-1]=c.findtext('{*}v','') or c.findtext('.//{*}t','')
  grid.append([cells.get(j,'') for j in range(len(grid[0]) if grid else max(cells)+1)])
 return records(grid)
def both(name,mode):
 base=d/name
 files=[base/(mode+'.'+ext) for ext in ['csv','xlsx']]
 with files[0].open(encoding='utf-8-sig',newline='') as f: grid=list(csv.reader(f))
 ix=grid.index([]) if [] in grid else len(grid)
 data=records(grid[:ix])
 with zipfile.ZipFile(files[1]) as z:
  assert z.testzip() is None
  other=xmlsheet(z,1)
  assert data==other,(name,mode,len(data),len(other),[(k,x[k],y.get(k)) for x,y in zip(data,other) for k in x if x[k]!=y.get(k)][:3])
  derivative=[]
  if ix<len(grid):
   derivative=records(grid[ix+2:])
   assert derivative==xmlsheet(z,2)
 return {'matchingCells':True,'files':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in files},'rows':data,'derivatives':derivative}
def total(rows,k):return sum(float(x[k] or 0) for x in rows)
out={'raw':{},'reconciled':{}}
chart={}
cross={}
for name in ['../phase10.4/rendered','supplied','independent','challenge','opening-first','sale-first']:
 for mode in out:
  record=both(name,mode)
  rows=record['rows']
  active=[x for x in rows if x['Counted'] in ('Yes','Partial')]
  record['includedOpenValue']=total(active,'Open Value INR')
  if name.startswith('..'):
   assert record['includedOpenValue']==(7250 if mode=='raw' else 6770)
  else:
   record['eligibleRealised']=total([r for r in rows if r['Counted']=='Historical'],'P&L')
   record['unrealisedINR']=total([r for r in active if r['Open Value INR']],'Effective Open P&L (Native)')
   record['pricedCapital']=total([r for r in active if r['Open Value INR']],'Effective Open Cost (Native)')
   assert record['includedOpenValue']==total(rows,'Open Value INR')
   if name in ['supplied','independent']:
    j=next(r for r in rows if r['Ticker']=='JPL' and r['Status']=='Active')
    assert [j[k] for k in ['Original Quantity','Closed Quantity','Effective Counted Quantity','Open Value INR','Effective Open P&L (Native)','Counted']]==['10','4','6','720','120','Partial']
    assert j['Quantity']==('10' if mode=='raw' else '6')
    assert not any(r['Ticker'] in ['TWIN','RELIANCE','REVISION','DANGLING','OVER'] for r in active)
  out[mode][name]=record
  print(name,mode,len(rows),record['includedOpenValue'])
 if name.startswith('..'):continue
 v=read(name+'/views')
 a=out['raw'][name]
 raw=a['rows']
 recon=out['reconciled'][name]['rows']
 assert len(raw)==len(v['holdings']['rows'])-1
 assert [r['Ticker'] for r in raw if r['Counted']!='No']==[r['Ticker'] for r in recon]
 held=v['holdings']['rows'][1:]
 groups=v['all']['rows'][1:]+v.get('all2',{'rows':[]})['rows'][1:]
 mapping=[]
 for i,(row,display) in enumerate(zip(raw,held)):
  sym=row['Ticker']
  assert sym in display[2],(name,sym,display)
  assert row['Original Quantity']==row['Quantity']
  assert display[8]==(row['Effective Counted Quantity'] if row['Counted']=='Partial' else row['Original Quantity'])
  if row['Counted']=='No':assert display[14]=='—' and row['Exclusion Reason']
  group=next((g for g in groups if sym in g[1]),None)
  assert group,(name,sym)
  if row['Unresolved Quantity']!='0':assert group[3]=='Needs reconciliation' and not row['Open Value INR'] and group[9]=='—'
  mapping.append({'ticker':sym,'rawIndex':i,'holding':display,'group':group,'status':row['Reconciliation Status'],'reason':row['Exclusion Reason']})
 chart[name]=v['charts']['text']
 cross[name]={'views':name+'/views.json','holdingsColumns':v['holdings']['rows'][0],'allColumns':v['all']['rows'][0],'rows':mapping,'dashboard':v['dashboard']['text'],'analytics':v['analytics']['text'],'reloadMatches':v['holdings']['rows']==v['reloaded']['rows']}
 if name in ['supplied','independent']:
  source=read('../phase10.5/browser-ledger' if name=='supplied' else 'custom')
  assert [(r['ticker'],r['quantity']) for r in source]==[(r['Ticker'],int(r['Quantity'])) for r in raw]
  expected=[5570,3600,770,1320] if name=='supplied' else [2580,1748,472,1190]
  for mode in out:
   assert [out[mode][name][k] for k in ['includedOpenValue','pricedCapital','unrealisedINR','eligibleRealised']]==expected
  for page in ['dashboard','holdings','all']:
   assert f'{expected[0]:,}' in v[page]['text'] and f'{expected[2]:,}' in v[page]['text']
  for amount in [expected[2],expected[3],expected[2]+expected[3]]:assert f'{amount:,}' in chart[name]
  for reason in ['known acquisition cost','a market price','linked sales exceed','uncertain lot match','opening not found','conflicting sale execution']:assert reason in chart[name]
  assert '6 priced equity exits' in v['analytics']['text']
  cross[name]['expected']=expected
assert 'an exchange rate' in chart['independent'] and 'Confirm direction' in read('challenge/views')['derivatives']['text']
for mode in out:save(mode+'-export-verification',out[mode])
save('chart-classification',{'rendered':chart,'derivatives':read('challenge/views')['derivatives']['text'],'note':'Equity chart excludes unknown inputs correctly for valid records. Invalid status interpretations from the input paths reach the charts as genuine P&L.'})
save('cross-surface-reconciliation',cross)


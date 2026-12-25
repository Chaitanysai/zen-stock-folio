from pathlib import Path
import os,zipfile,json,xml.etree.ElementTree as X,io,sys,csv,base64,re
from collections import Counter
from decimal import Decimal as D
out=Path(__file__).parent
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'),parse_float=D)
def save(n,v):(out/(n+'.json')).write_text(json.dumps(v,default=str,indent=2),encoding='utf8')
def cells(source):
 with zipfile.ZipFile(source) as z:
  shared=[''.join(x.itertext()) for x in X.fromstring(z.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in z.namelist() else []
  for c in X.fromstring(z.read('xl/worksheets/sheet1.xml')).iterfind('.//{*}c'):
   s=c.findtext('{*}v','')
   yield c.get('r'),shared[int(s)] if c.get('t')=='s' else ''.join(c.itertext()) if c.get('t')=='inlineStr' else s
g,s,z=[read(Path(os.environ['ZF_FIXTURES'])/f['file']) for f in read(out.parent/'phase10.9c/sanitized-fixture-inventory.json')['fixtures'][:3]]
tr=g['realisedRows']
a=g['unrealisedRows'][0]
ze=z['equityAggregates']
def total(rows,k):return sum(D(r[k]) for r in rows)
groups=s['realisedAggregates']
residuals=[max(abs(total([t for t in tr if t['isin']==r['isin']],k)-D(r[k])) for k in ['quantity','buyValue','sellValue','realisedPnl']) for r in groups]
matched=sum(v<D('0.0000001') for v in residuals)
assert matched==len(set(t['isin'] for t in tr))==len(groups)
assert all(a[k]==s['unrealisedAggregates'][0][k] for k in ['isin','quantity','buyValue','closingValue','unrealisedPnl'])
def leg(rows):
 gross=total(rows,'sellValue')-total(rows,'buyValue')
 return gross
def holding(q,b,m):return dict(units=q,cost=b,value=m,unrealized=m-b)
h={'HEROMOTORS':holding(a['quantity'],a['buyValue'],a['closingPrice']*a['quantity'])}
for r in ze:
 if r['openQuantity']:h[r['symbol']]=holding(r['openQuantity'],r['openValue'],r['openQuantity']*r['previousClosingPrice'])
def combined(rows):return {**{k:total(rows,k) for k in ['units','cost','value','unrealized']},'gross':leg(tr)+leg(ze)}
confirmed=combined(list(h.values()))
review=combined(list(h.values())[1:])
zc=dict(cells(os.environ['ZERODHA_BOOK']))
fees=[zc['C'+str(i)] for i in range(24,34)]
fee=sum(map(D,fees))
gg=dict(gross=leg(tr),reported=total(tr,'realisedPnl'),buy=total(tr,'buyValue'),sell=total(tr,'sellValue'),matched=matched,groups=len(groups),largestRawResidual=max(residuals),salesRows=len(tr),charges=g['summary']['totalCharges'],rights=sum(t['buyValue']==t['sellValue']==0 for t in tr),open=h['HEROMOTORS'])
zz=dict(gross=leg(ze),reported=total(ze,'realizedPnl'),buy=total(ze,'buyValue'),sell=total(ze,'sellValue'),rows=len(ze),open=list(h.values())[1:],C15=zc['C15'],C24through33=fees,sum=fee,delta=D(zc['C15'])-fee,net=leg(ze)-D(zc['C15']))
if len(sys.argv)==1:
 save('independent-financial-oracle',dict(method='Python Decimal parsed directly from protected JSON numbers. Sell minus buy totals across closed legs, open units times mark minus open basis. Groww trade groups compared by ISIN on units, buy, sale and realized. Equity sheet1 raw XML fee cells.',groww=gg,zerodha=zz,holdings=h,original=confirmed,missingDetail=review))
 print(confirmed,review,matched,zz['delta'])
else:
 data=json.load(sys.stdin)
 raw=base64.b64decode(data['bytes'])
 if data['format']=='CSV':rows=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
 else:
  byrow={}
  for key,v in cells(io.BytesIO(raw)):
   col,num=re.fullmatch('([A-Z]+)([0-9]+)',key).groups()
   byrow.setdefault(int(num),{})[col]=v
  fields=byrow.pop(1)
  rows=[{fields[k]:v for k,v in row.items()} for row in byrow.values()]
 def n(r,k):return D(str(r.get(k) or '0').replace(',',''))
 def add(k):return sum(n(r,k) for r in rows)
 def money(k):return add(k).quantize(D('.01'))
 pending=[r for r in rows if r.get('Statement basis')=='summary-open-unresolved']
 active=[r for r in rows if n(r,'Effective Counted Quantity')]
 actual=dict(units=add('Effective Counted Quantity'),cost=money('Effective Open Cost (Native)'),value=money('Open Value INR'),unrealized=money('Calculated unrealised P&L'),gross=money('Calculated realised P&L'))
 expected=review if data['missing'] else confirmed
 def signature(r):return (r['isin'],D(r['quantity']),D(r['buyValue']),D(r['sellValue']))
 source=Counter(signature(t) for t in tr+ze if t['quantity'] and (t['buyValue'] or t['sellValue']))
 sold=Counter((r.get('ISIN'),n(r,'Quantity'),n(r,'Reported cost'),n(r,'Reported value')) for r in rows if r['Status']!='Active')
 blank=['Entry Date','Entry Price','Trade ID','Execution ID','Open Value INR','Effective Open Cost (Native)','Calculated unrealised P&L']
 ok=all(r.get('Counted')=='No' and r.get('Reconciliation Status')=='Needs reconciliation' and all(not r.get(k) for k in blank) and n(r,'Reported cost')==a['buyValue'] and n(r,'Reported value')==a['closingValue'] for r in pending)
 oq=add('Original Quantity')
 closed=add('Closed Quantity')
 unresolved=add('Unresolved Quantity')
 holds={r['Ticker']:n(r,'Effective Counted Quantity') for r in active}
 result=dict(mode=data['mode'],format=data['format'],missing=data['missing'],rows=len(rows),totals=actual,original=oq,closed=closed,unresolved=unresolved,holdings=holds,reported=money('Reported realised P&L'),pendingRows=len(pending),unknownsAndEvidence=ok,sourceSales=sum(source.values()),matchedSales=sum((source&sold).values()),excessSales=sum((sold-source).values()),datedZ=sum(bool(r.get('Entry Date') or r.get('Exit Date')) for r in rows if r.get('Source','').lower()=='zerodha'))
 result['pass']=len(rows)==409 and source==sold and actual==expected and result['reported']==expected['gross'] and not result['datedZ'] and ok and len(pending)==int(data['missing']) and unresolved==144*int(data['missing']) and oq==closed+unresolved+actual['units'] and holds=={k:v['units'] for k,v in h.items() if not data['missing'] or k!='HEROMOTORS'}
 print(json.dumps(result,default=str))


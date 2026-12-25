from pathlib import Path
import os,zipfile,xml.etree.ElementTree as ET,re,json
from decimal import Decimal as N
def sheets(source,count):
 z=zipfile.ZipFile(source)
 assert z.testzip() is None
 strings=[]
 if 'xl/sharedStrings.xml' in z.namelist():
  strings=[''.join(t.text or '' for t in si.findall('.//{*}t')) for si in ET.fromstring(z.read('xl/sharedStrings.xml'))]
 sheets=[]
 for i in range(1,count+1):
  rows={}
  for c in ET.fromstring(z.read('xl/worksheets/sheet%d.xml'%i)).findall('.//{*}c'):
   key=c.get('r'); col,num=re.match('([A-Z]+)([0-9]+)',key).groups()
   v=c.findtext('{*}v'); typ=c.get('t','n')
   if typ=='inlineStr':v=''.join(t.text or '' for t in c.findall('.//{*}t'))
   if not v:continue
   rows.setdefault(int(num),{})[col]=strings[int(v)] if typ=='s' else N(v) if typ=='n' else v
  sheets.append(rows)
 return sheets
def read(b):return sheets(os.environ[b+'_BOOK'],2)
g,s=read('GROWW')
z,a=read('ZERODHA')

import csv,io,sys,base64
from collections import Counter
from datetime import datetime
def money(n):return n.quantize(N('0.01'))
def save(name,d):Path(__file__).with_name(name+'.json').write_text(json.dumps(d,default=str,indent=2))
def date(v):return datetime.strptime(v,"%d-%m-%Y").date().isoformat()
sales=[g[i] for i in range(28,395)]
summary=[s[i] for i in range(4,144)]
equity=[z[i] for i in range(39,80)]
assert len(set(r['B'] for r in summary))==140
for r in summary:
 group=[t for t in sales if t['B']==r['B']]
 assert group and all(abs(sum(t[k] for t in group)-r[l])<=N('0.00000000002') for k,l in zip('CFIJ','CEGH'))
assert all(g[399][k]==s[149][l] for k,l in zip('BCFIJ','BCEGH'))
assert s[49]['I']=='#NUM!' and s[49]['C']==1 and s[49]['E']==s[49]['G']==0
rights=ET.fromstring(zipfile.ZipFile(os.environ['GROWW_BOOK']).read('xl/worksheets/sheet2.xml')).find(".//{*}c[@r='I49']")
assert rights.get('t')=='e' and rights.find('{*}f') is None
listings=json.loads(Path('src/lib/market-data/equityListings.json').read_text())
known={t[0] for group in ('NSE','BSE') for t in listings[group]}
history=[r for r in sales if r['B'] not in known]
assert len(history)==19 and len(set(r['B'] for r in history))==6
assert all(t['I']-t['F']==t['J'] for t in sales)
assert all(money(t['F']-t['E'])==money(t['G']) for t in equity)
def sumcol(rows,k):return sum(t[k] for t in rows)
def baseline():
 gw=sumcol(sales,'I')-sumcol(sales,'F')
 fees=sum(g[i]['B'] for i in range(13,23))
 assert fees==g[23]['B']
 charges=sum(z[i]['C'] for i in range(24,34))
 adjustments=sum(a[i]['E']-a[i]['D'] for i in range(16,60))
 assert adjustments==z[16]['C']
 opens=[t for t in equity if t['J']]
 value=sum(t['I']*t['J'] for t in opens)
 cost=sumcol(opens,'L')
 assert money(value-cost)==money(sumcol(opens,'M'))
 assert g[399]['C']*g[399]['H']==g[399]['I']
 result=dict(method="ZIP XML cell addresses with decimal arithmetic. No application or SheetJS computations.",groww=dict(rows=len(sales),matched=len(summary),gross=gw,charges=fees,net=gw-fees,unmapped=len(history),historicalContribution=sumcol(history,'J'),rights=dict(type='e',quantity=s[49]['C'],formula=False,error=s[49]['I']),open=g[399]['C'],cost=g[399]['F'],value=g[399]['I'],unrealized=g[399]['I']-g[399]['F']),zerodha=dict(rows=len(equity),closed=sum(bool(t['D']) for t in equity),gross=sumcol(equity,'F')-sumcol(equity,'E'),fees=charges,reported=z[15]['C'],other=adjustments,open={r['B']:r['J'] for r in opens},cost=cost,value=value,unrealized=value-cost))
 save('oracle',result)
 print(result)
def check(data):
 raw=base64.b64decode(data['content'])
 if data['format']=='csv': rows=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
 else:
  page=sheets(io.BytesIO(raw),1)[0]
  rows=[{page[1][k]:v for k,v in r.items()} for i,r in page.items() if i>1]
 def num(r,k):return N(str(r.get(k) or '0'))
 def total(k):return sum(num(r,k) for r in rows)
 expected=Counter((r['B'],r['A'],r['C'],date(r['D']),date(r['G']),r['F'],r['I'],r['J']) for r in sales if r['B']!=s[49]['B'])
 actual=Counter((r.get('ISIN'),r.get('Stock Name'),num(r,'Quantity'),r.get('Entry Date'),r.get('Exit Date'),num(r,'Reported cost'),num(r,'Reported value'),num(r,'Reported realised P&L')) for r in rows if r['Source'].lower()=='groww' and r['Status']!='Active')
 ze=Counter((t['C'],t['D'],t['E'],t['F'],t['G']) for t in equity if t['D'])
 za=Counter((r.get('ISIN'),num(r,'Quantity'),num(r,'Reported cost'),num(r,'Reported value'),num(r,'Reported realised P&L')) for r in rows if r['Source'].lower()=='zerodha' and r['Status']!='Active')
 active=[r for r in rows if r['Status']=='Active']
 holds={r['Ticker']:[num(r,k) for k in ('Quantity','Effective Open Cost (Native)','Open Value INR','Calculated unrealised P&L')] for r in active}
 print(json.dumps(dict(mode=data['mode'],format=data['format'],rows=len(rows),growwMatches=sum((actual&expected).values()),zerodhaMatches=sum((za&ze).values()),historical=sum(r.get('Statement basis')=='historical-unmapped' for r in rows),holds=holds,reported=total("Reported realised P&L"),realized=total("Calculated realised P&L"),unrealized=total("Calculated unrealised P&L"),units=total('Original Quantity'),closed=total("Closed Quantity"),effective=total("Effective Counted Quantity"),unresolved=total("Unresolved Quantity"),openRealized=sum(num(r,'Reported realised P&L') for r in active),fabricatedZDates=sum(bool(r.get('Entry Date') or r.get('Exit Date')) for r in rows if r['Source'].lower()=='zerodha')),default=str))
if len(sys.argv)>1:check(json.load(sys.stdin))
else:baseline()

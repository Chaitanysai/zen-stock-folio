// Emulator-only owner review. Stored prices deliberately have no live provenance.
import {sample} from './fixtures.mjs'
const rows=[
 ['ZFCREST','Crest Bank','Banks',825,910,42],
 ['ZFGRID','Grid Power','Energy',480,453,65],
 ['ZFLEAF','Leaf Foods','Consumer',310,355,72],
 ['ZFARC','Arc Systems','Technology',1140,1360,23],
 ['ZFMED','Medica Labs','Healthcare',785,720,28],
 ['ZFRAIL','Rail Works','Industrials',262,288,56],
 ['ZFNOVA','Nova Finance','Banks',520,0,18],
 ['ZFORBIT','Orbit Systems','Technology',113,129,14],
 ['ZFCOVE','Cove Textiles','',188,190,40],
 ['ZFPORT','Port Services','Industrials',330,370,32],
 ['ZFPINE','Pine Motors','Auto',600,558,16],
 ['ZFLAKE','Lake Software','Technology',710,790,11]
]
const stocks=rows.map(([ticker,stockName,sector,entryPrice,cmp,quantity],i)=>({
 ...sample.stocks[0],ticker,stockName,entryPrice,cmp,quantity,
 entryDate:'2026-'+String(i%6+1).padStart(2,'0')+'-12',
 ...(sector?{sector}:{}),...(i===7?{market:'US',currency:'USD'}:{}),
 ...(i>=9?{exitPrice:cmp,exitDate:'2026-08-14',status:cmp>entryPrice?'Sold Profit':'Sold Loss'}:{}),
 ...(i%3===0?{notes:{tradeReason:'Synthetic review position',strategyUsed:'Quarterly review'}}:{})
}))
export const review={...sample,stocks,executions:[],
 trades:stocks.slice(0,4).map(({ticker,entryPrice,cmp})=>({ticker,entryPrice,livePrice:cmp,target1:entryPrice+80,target2:entryPrice+160,target3:entryPrice+240,stopLoss:entryPrice-70,trailingStopLoss:entryPrice-40})),
 watchlist:[900,415,390,1280,500].map((low,i)=>({
 ...sample.watchlist[0],stockName:stocks[i===4?6:i].ticker,sector:stocks[i===4?6:i].sector,
 cmp:stocks[i===4?6:i].cmp,entryZoneLow:low,entryZoneHigh:low+25,stopLoss:low-40,target1:low+60,target2:low+90,target3:low+130
 })),
 alerts:stocks.slice(0,3).map(({ticker,cmp},i)=>({...sample.alerts[0],id:'demo-'+i,ticker,targetPrice:cmp+45})),
 fnoTrades:['FUT','CE','PE'].map((instrumentType,i)=>({
 id:'demo-fno-'+i,instrumentType,symbol:stocks[i].ticker,expiry:'28-Jan-2027',lotSize:25,lots:2,
 entryPrice:[820,24,18][i],entryDate:'2026-12-01',ltp:[845,21,12][i],
 ...(i?{strike:i===1?460:350}:{}),status:i===2?'Closed Loss':'Open',
 ...(i===2?{exitPrice:12,exitDate:'2026-12-15'}:{})
 }))
}

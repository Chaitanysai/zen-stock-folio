// Synthetic test records only. No actual exchange quotes or broker requests.
const stock=(ticker,entryPrice,cmp,quantity)=>({ticker,stockName:ticker,entryPrice,cmp,quantity,entryDate:'2026-01-06',status:'Active',market:'NSE',currency:'INR',source:'manual'})
export const empty={stocks:[],trades:[],watchlist:[],alerts:[],fnoTrades:[],executions:[]}
export const sample={...empty,
 stocks:[stock('ZFALPHA',100,120,10),stock('ZFBETA',200,180,5),
 {...stock('ZFGAMMA',80,100,2),exitPrice:100,exitDate:'2026-02-10',status:'Sold Profit',source:'indmoney'}],
 executions:['BUY','SELL'].map((side,i)=>({id:'indmoney:synthetic-'+i,source:'indmoney',market:'NSE',currency:'INR',ticker:'ZFGAMMA',side,quantity:2,price:i?100:80,executedAt:(i?'2026-02-10':'2026-01-06')+'T05:00:00Z'})),
 watchlist:[{stockName:'ZFDELTA',cmp:0,entryZoneLow:90,entryZoneHigh:95,stopLoss:80,target1:110,target2:120,target3:130,rsi:0,sma50:0,ema10:0,ema21:0}],
 alerts:[{id:'synthetic-1',ticker:'ZFALPHA',type:'target_hit',direction:'above',targetPrice:150,triggered:false,createdAt:'2026-01-06T05:00:00Z'}]
}

import {sample,empty} from './fixtures.mjs'
import assert from 'node:assert/strict'
const auth='http://127.0.0.1:9099'
const project='demo-zenfolio-v2'
const db='http://127.0.0.1:8188/v1/projects/'+project+'/databases/(default)/documents/portfolios/'
const post=async(method,data)=>{
 const r=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:'+method+'?key=demo-local-only',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error(method+' failed '+r.status)
 return r.json()
}
function value(v){
 if(Array.isArray(v))return {arrayValue:{values:v.map(value)}}
 if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,value(x)]))}}
 return {[typeof v==='number'?'integerValue':typeof v+'Value']:v}
}
const password=process.env.ZF_LOCAL_PASSWORD
assert.ok(password,'Use the seed command in dev:v2')
// Opt in only for isolated recovery runs. Same synthetic inputs as ZF-005.
const fixtures = {sample, empty}
if (process.env.ZF_RECOVERY === '1') {
  fixtures.dense = {
    ...sample,
    stocks: Array.from({length:14}, (_,i) => ({
      ...sample.stocks[0], ticker:'ZFSYN'+String.fromCharCode(65+i),
      stockName:'Synthetic Long Company Name Industries International Limited '+i,
      sector:['Banks','IT','Energy','Retail'][i%4], quantity:1000+i, entryPrice:12345+i,
      cmp:i===1 ? 0 : 12500-i, ...(i%5===0 ? {currency:'USD',market:'US'} : {})
    })),
    fnoTrades:[{id:'synthetic-fut',instrumentType:'FUT',symbol:'ZFSYN',expiry:'28-Jan-2027',
      lotSize:10,lots:2,entryPrice:100,entryDate:'2026-12-01',status:'Open'}]
  }
}
// Only synthetic invitations use the rules-test context. Portfolio writes below use the signed-in account.
const {initializeTestEnvironment}=await import("@firebase/rules-unit-testing")
const testEnv=await initializeTestEnvironment({projectId:project,firestore:{host:"127.0.0.1",port:8188}})
try {
 await testEnv.withSecurityRulesDisabled(async ctx=>{
  const store=ctx.firestore()
  for(const name of Object.keys(fixtures)) await store.doc("invites/"+name+"@example.invalid").set({active:true})
 })
} finally { await testEnv.cleanup() }
let first
for(const [name,snapshot] of Object.entries(fixtures)){
 const email=name+'@example.invalid'
 const account=await post('signUp',{email,password,returnSecureToken:true})
 await post('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:account.idToken})
 const codes=await (await fetch(auth+'/emulator/v1/projects/'+project+'/oobCodes',{redirect:'error'})).json()
 await post('update',{oobCode:codes.oobCodes.find(x=>x.email===email).oobCode})
 const {localId:uid,idToken}=await post('signInWithPassword',{email,password,returnSecureToken:true})
 const headers={Authorization:'Bearer '+idToken,'Content-Type':'application/json'}
 const r=await fetch(db+uid+'?currentDocument.exists=false',{method:'PATCH',headers,redirect:'error',body:JSON.stringify(value({uid,snapshot}).mapValue)})
 assert.equal(r.status,200)
 if(first)assert.equal((await fetch(db+first,{headers,redirect:'error'})).status,403)
 first=uid
 console.log(name,'verified and saved')
}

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
let first
for(const [name,snapshot] of Object.entries({sample,empty})){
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

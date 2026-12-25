// Synthetic emulator-only interoperability control. Output never includes credentials.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto')
const modules=path.resolve(process.env.APPDATA,'npm/node_modules')
const host='127.0.0.1',port=9099,projectId='demo-zenfolio-migration'
const cli=process.argv[2]||path.join(modules,'firebase-tools')
const {AuthEmulator}=require(path.join(cli,'lib/emulator/auth/index.js'))
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),bcrypt=require('bcryptjs')
const auth=new AuthEmulator({host,port,projectId,singleProjectMode:false})
process.env.FIREBASE_AUTH_EMULATOR_HOST=host+':'+port
const report={version:require(path.join(cli,'package.json')).version,projectId,results:[]}
async function run(){
 await auth.start()
 try{
 for(const id of [projectId,'demo-zenfolio-auth']){
  console.log(id)
  const app=initializeApp({projectId:id},id),admin=getAuth(app)
  for(const method of ['create','import']){
   console.log(method)
   const uid=method+id,email=uid+'@example.test',password=crypto.randomBytes(18).toString('hex')
   const base={uid,email,emailVerified:true}
   let count=1
   if(method==='create')await admin.createUser({...base,password})
   else count=(await admin.importUsers([{...base,passwordHash:Buffer.from(bcrypt.hashSync(password,10))}],{hash:{algorithm:'BCRYPT'}})).successCount
   const retrieved=(await admin.getUser(uid)).email===email
   const reply=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-only',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})})
   const data=await reply.json()
   report.results.push({id,method,count,retrieved,status:reply.status,sameUid:data.localId===uid,reason:reply.ok?null:String(data.error?.message).split(' ')[0]})
  }
  await deleteApp(app)
 }
 fs.writeFileSync(path.join(__dirname,'auth-control.json'),JSON.stringify(report,null,2))
 }finally{await auth.stop()}
}
run().catch(e=>{console.error(e.name,e.code);process.exitCode=1})


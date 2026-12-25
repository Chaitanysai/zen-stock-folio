const fs=require('fs'),dir=__dirname+'/',read=k=>JSON.parse(fs.readFileSync(dir+k+'.json')),save=(n,v)=>fs.writeFileSync(dir+n+'.json',JSON.stringify(v,null,2))
const verdict='B. NOT ACCEPTED — SCORE BELOW 95 OR ONE OR MORE MANDATORY GATES FAIL.'
const scorecard=[
 ['Visual design and consistency',19,25,'Preserved surfaces and accents. Material 568px Dashboard displacement and uninformative status text.'],
 ['Functional completeness',15,20,'Core journeys work. Unsupported sale entry and conflicting evidence still admitted.'],
 ['Financial integrity',11,20,'Original economic controls pass. False open exposure and unresolved quantity depend on input or order.'],
 ['Accessibility and responsiveness',13,15,'Keyboard, reduced motion, native zoom and viewport checks pass. Dialog overflow and warning placement remain.'],
 ['Engineering quality',8,10,'Strong regression results. Historical governance gate unresolved and coverage missed overlapping statements.'],
 ['Security and release readiness',8,10,'No tested leakage or unauthorized change. Production build and production persistence not verified.']
]
const gates={'Anti-AI-Slop':'PASS within reviewed design language. Existing component hierarchy, surfaces and accent system retained. Geometry scored separately.','Financial integrity':'FAIL','Security clearance within tested scope':'PASS','Repository preservation':'PASS','OpenSpec governance':'FAIL','Zero unresolved P0/P1 defects':'FAIL'}
const blockers={P1:['SaleProceeds interpreted as active acquisition','Duplicate summary or missing date changes unresolved quantity by 144 across permutations'],P2:['Conflicting reported P&L admitted','Desktop Dashboard gap and orphaned review notice'],governance:read('openspec-independent-assessment').failures,external:['Legitimate Firebase build configuration unavailable'],scope:'No fixes authorized. No Phase 10.10 or deployment.'}
const total=scorecard.reduce((a,r)=>a+r[1],0)
save('scorecard',{total,threshold:95,columns:['category','awarded','maximum','rationale'],scorecard})
save('mandatory-gates',gates);save('remaining-blockers',blockers);save('final-verdict',{verdict,total,threshold:95,gates,blockers,ownerDecisionPending:true})
const downloads=read('all-downloads')
save('independent-export-verification',downloads)
const repo=read('repository-preservation')
const patterns=/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|AIza[\w-]{35}|ghp_[A-Za-z0-9]{36}|Bearer [A-Za-z0-9_.-]{24,}/
const flagged=fs.readdirSync(dir).filter(n=>/\.(log|json|md|csv|jsonl)$/.test(n)&&patterns.test(fs.readFileSync(dir+n,'utf8')))
save('security-repository-independent-verification',{...repo,downloads:downloads.files.length,exportPatternHits:downloads.files.filter(v=>v.sensitivePattern).length,credentialPatternHits:flagged.length,limits:'Pattern and schema inspection, not exhaustive DLP. Sanitized trade records and instrument identifiers present by design. Keep local.',isolation:'Fresh headless contexts, sessionStorage, provider mocks, abort non-local page requests. No live broker or database operation. No source, dependency or production configuration change.'})
console.log(total,flagged.length)

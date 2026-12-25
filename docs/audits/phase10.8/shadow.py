from pathlib import Path as P
import shutil,hashlib,json
import sys
x=P(sys.argv[1])
x.mkdir()
entry=json.loads(P('docs/audits/phase10.8/entry.json').read_bytes())
copied={}
for name,h in entry['hashes'].items():
 if name.startswith(('src/','functions/','local/','public/','scripts/','api/','supabase/')) or name in ['index.html','package.json','firebase.json','firestore.rules','firestore.indexes.json','wrangler.toml','components.json','README.md'] or ('/' not in name and ('config' in name)):
  file=x/name
  file.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(name,file)
  assert hashlib.sha256(file.read_bytes()).hexdigest()==h
  copied[name]=h
print(len(copied))
P('docs/audits/phase10.8/shadow.json').write_text(json.dumps(copied,indent=1))

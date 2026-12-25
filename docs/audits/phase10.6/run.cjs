const {buildSync}=require('esbuild'),path=require('path');
const {outputFiles}=buildSync({entryPoints:[path.join(__dirname,process.argv[2]+'.mjs')],bundle:true,platform:'node',format:'cjs',packages:'external',alias:{'@':path.resolve('src')},write:false});
new Function('require',outputFiles[0].text)(require);

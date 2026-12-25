const fs=require('fs'),source=fs.readFileSync(__dirname+'/../phase10.9h-stage1/geometry-probe.cjs','utf8')
new Function('require','__dirname',source.replace('geometry-probe.json',process.argv[2]+'.json'))(require,__dirname)

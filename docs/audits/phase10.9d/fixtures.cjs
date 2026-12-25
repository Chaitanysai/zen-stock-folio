const esbuild=require("esbuild"),fs=require("fs"),path=require("path");
const source=fs.readFileSync("src/lib/statement109d.test.ts","utf8").split('it("typed cells')[0];
const bundle=esbuild.buildSync({stdin:{contents:source+"\nexport {groww,zerodha,trade,scrip,equity}; export * from './statementImport'; export * from './portfolio/positions'; export * from './portfolio/valuation'; export * from './portfolio/workbookCells'; export * from './portfolio/pnlCharts'; export * from './portfolio/csvImport';",loader:"ts",resolveDir:path.resolve("src/lib")},bundle:true,write:false,platform:"node",format:"cjs",alias:{"@":path.resolve("src")}});
new Function("module","require",bundle.outputFiles[0].text)(module,require);

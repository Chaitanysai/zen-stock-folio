import type { CellObject, WorkSheet } from "xlsx";

export function financialCell(cell?: CellObject) {
  if (!cell) return {kind:"blank",value:""};
  if (cell.t==="e") return {kind:cell.f?"formula-error":"error",value:cell.w || "#ERROR!"};
  if (cell.f) return cell.t==="n" && Number.isFinite(cell.v)
    ? {kind:"cached-number",value:cell.v}
    : {kind:"invalid-cache",value:"#ERROR!"};
  return {kind:cell.t==="n"?"number":cell.v==null?"blank":"text",value:cell.v??""};
}

// SheetJS converts Excel errors to defval in row arrays. Recover typed evidence
// using the bounded source range. Never evaluate workbook expressions.
export function preserveWorkbookCells(page:WorkSheet, matrix:unknown[][], origin:{r:number,c:number},
  decode:(address:string)=>{r:number,c:number}) {
  const diagnostics:string[]=[];
  for (const address of Object.keys(page)) {
    if (address.startsWith("!")) continue;
    const cell=page[address];
    if (cell.t!=="e" && !cell.f) continue;
    const {r,c}=decode(address);
    const row=matrix[r-origin.r];
    if (!row || c<origin.c || c-origin.c>255) continue;
    const {kind,value}=financialCell(cell);
    row[c-origin.c]=value;
    if(kind!=="cached-number") diagnostics.push(`${address} (${kind}, type ${cell.t}): ${value}`);
  }
  return diagnostics;
}
